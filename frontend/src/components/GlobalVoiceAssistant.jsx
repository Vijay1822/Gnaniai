import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic,
  MicOff,
  Sparkles,
  Send,
  X,
  Volume2,
  VolumeX,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ExternalLink,
  ChevronRight,
  Package,
  ShoppingCart,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  Layers,
  CornerDownLeft,
} from 'lucide-react';
import {
  sendVoiceQuery,
  confirmVoiceAction,
  undoInventoryTransaction,
  sendVoiceTTS,
  sendVoiceSTT,
} from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { voicePlayback, prepareTextForSpeech } from '../services/voicePlaybackController';

const QUICK_COMMANDS = [
  'Add 5 kg of Ashirvaad atta',
  'We sold 2 packets of Parle-G biscuits',
  'Which products are running low?',
  "Show today's sales",
  'Create a purchase order for 20 kg of sugar',
  'Open inventory',
  'Undo my last stock update',
];

export default function GlobalVoiceAssistant({
  activePage,
  setActivePage,
  onNavigate,
  onDataUpdated,
}) {
  const { lang, t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  
  // Strict lifecycle state machine: 'IDLE' | 'REQUESTING_PERMISSION' | 'LISTENING' | 'PROCESSING' | 'SPEAKING' | 'ERROR'
  const [voiceState, setVoiceState] = useState('IDLE');
  const [statusMessage, setStatusMessage] = useState('');
  
  // Connect to centralized VoicePlaybackController
  const [playbackState, setPlaybackState] = useState(voicePlayback.getState());
  const audioMuted = playbackState.isMuted;

  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Namaste! I am StockSaathi AI. Speak or type any business command (e.g. "Open inventory", "Billing kholo", "Customer wants 5 kg rice", "Show money leakage").',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const [latestReceipt, setLatestReceipt] = useState(null);
  const [undoLoading, setUndoLoading] = useState(false);

  const recognitionRef = useRef(null);
  const messagesEndRef = useRef(null);
  const activeSessionIdRef = useRef(0);
  const mediaStreamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const silenceTimeoutRef = useRef(null);
  const maxRecordingTimerRef = useRef(null);
  const lastTranscriptRef = useRef('');

  const isListening = voiceState === 'LISTENING' || voiceState === 'REQUESTING_PERMISSION';
  const isProcessing = voiceState === 'PROCESSING';
  const isSpeaking = voiceState === 'SPEAKING' || playbackState.isSpeaking;

  // Subscribe to centralized voicePlayback changes
  useEffect(() => {
    const unsubscribe = voicePlayback.subscribe((s) => {
      setPlaybackState(s);
      if (s.isSpeaking) {
        setVoiceState('SPEAKING');
      } else if (voiceState === 'SPEAKING') {
        setVoiceState('IDLE');
      }
    });
    return unsubscribe;
  }, [voiceState]);

  // Auto-scroll chat messages
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, pendingConfirmation, latestReceipt, voiceState]);

  const handleOpenAssistant = useCallback(() => {
    setIsOpen(true);
    voicePlayback.setPanelOpen(true);
  }, []);

  const handleCloseAssistant = useCallback(() => {
    setIsOpen(false);
    voicePlayback.setPanelOpen(false);
    if (silenceTimeoutRef.current) clearTimeout(silenceTimeoutRef.current);
    if (maxRecordingTimerRef.current) clearTimeout(maxRecordingTimerRef.current);
    if (recognitionRef.current) {
      try { recognitionRef.current.abort(); } catch (_) {}
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      try { mediaRecorderRef.current.stop(); } catch (_) {}
    }
    if (mediaStreamRef.current) {
      try { mediaStreamRef.current.getTracks().forEach((t) => t.stop()); } catch (_) {}
      mediaStreamRef.current = null;
    }
    setVoiceState('IDLE');
    setStatusMessage('');
  }, []);

  // Clean cleanup on unmount
  useEffect(() => {
    return () => {
      voicePlayback.terminateSession();
      if (silenceTimeoutRef.current) clearTimeout(silenceTimeoutRef.current);
      if (maxRecordingTimerRef.current) clearTimeout(maxRecordingTimerRef.current);
    };
  }, []);

  const stopActiveSpeech = useCallback(() => {
    voicePlayback.stopAllAudio();
    setVoiceState('IDLE');
  }, []);

  const speakText = useCallback(async (text) => {
    if (!text || audioMuted) {
      setVoiceState('IDLE');
      return;
    }
    setVoiceState('SPEAKING');
    await voicePlayback.speak(text, { lang });
    setVoiceState('IDLE');
  }, [audioMuted, lang]);

  // Central Router Navigation Allowlist
  const checkSemanticNavigation = useCallback((cmd) => {
    const text = String(cmd || '').toLowerCase().trim();
    if (!text) return null;

    // Inventory / Stock
    if (
      /(open|go to|show|take me to|navigate to|^)\s*(inventory|stock|items|products)\b|(इन्वेंट्री|स्टॉक|सामान|समान)\s*(खोल|दिखा|$)|(స్టాక్|సరుకులు|ఇన్వెంటరీ)\s*(చూపించు|ఓపెన్|$)/i.test(
        text
      )
    ) {
      const dest = 'Inventory Intelligence';
      if (onNavigate) onNavigate(dest);
      else if (setActivePage) setActivePage(dest);
      return dest;
    }

    // Billing / POS
    if (
      /(open|go to|show|take me to|navigate to|^)\s*(billing|pos|sales|cash counter)\b|(बिलिंग|पीओएस|बिक्री|कैश)\s*(खोल|दिखा|$)|(బిల్లింగ్|అమ్మకాలు)\s*(చూపించు|ఓపెన్|$)/i.test(
        text
      )
    ) {
      // If the command also mentions adding, changing, removing items, quantities, or products,
      // do NOT hijack it as pure navigation! Let the voice query pipeline process the bill population.
      const hasActionOrItems = /(add|remove|change|update|delete|create|prepare|with|for|kg|packet|piece|bottle|gram|litre|salt|atta|sugar|oil|rice|dal|biscuit|parle|tata|banao)/i.test(text);
      if (hasActionOrItems) {
        return null;
      }
      const dest = 'Sales & POS';
      if (onNavigate) onNavigate(dest);
      else if (setActivePage) setActivePage(dest);
      return dest;
    }

    // Suppliers / Orders / Procurement
    if (
      /(open|go to|show|take me to|navigate to|^)\s*(suppliers?|orders?|purchase|procurement)\b|(सप्लायर|आर्डर|खरीद)\s*(खोल|दिखा|$)|(సప్లయర్లు|ఆర్డర్లు)\s*(చూపించు|ఓపెన్|$)/i.test(
        text
      )
    ) {
      const dest = 'Suppliers & Procurement';
      if (onNavigate) onNavigate(dest);
      else if (setActivePage) setActivePage(dest);
      return dest;
    }

    // Money Leakage / Discrepancies
    if (
      /(leakage|supplier discrepancies|discrepancies|claims|credit notes|नुकसान|गड़बड़ी|లీకేజ్|వ్యత్యాసాలు)/i.test(
        text
      )
    ) {
      const dest = 'Suppliers & Procurement';
      if (onNavigate) onNavigate(dest);
      else if (setActivePage) setActivePage(dest);
      return dest;
    }

    // Khata / Customer Credit
    if (
      /(open|go to|show|take me to|navigate to|^)\s*(khata|finance|udhar|ledger|money|credit)\b|(खाता|उधार|लेखा)\s*(खोल|दिखा|$)|(ఖాతా|లెక్కలు|ఉద్దెర)\s*(చూపించు|ఓపెన్|$)/i.test(
        text
      )
    ) {
      const dest = 'Khata & Finance';
      if (onNavigate) onNavigate(dest);
      else if (setActivePage) setActivePage(dest);
      return dest;
    }

    // Overview / Home
    if (
      /(open|go to|show|take me to|navigate to|^)\s*(overview|dashboard|home)\b|(होम|डैशबोर्ड)\s*(खोल|दिखा|पर जाओ|$)|(హోమ్|డ్యాష్‌బోర్డ్)\s*(చూపించు|ఓపెన్|$)/i.test(
        text
      )
    ) {
      const dest = 'Overview';
      if (onNavigate) onNavigate(dest);
      else if (setActivePage) setActivePage(dest);
      return dest;
    }

    // Guided Tour / Help explore
    if (
      /(open|go to|show|take me to|navigate to|start|^)\s*(tour|guide|walkthrough|explore)\b|(टूर|गाइड)\s*(खोल|दिखा|शुरू|$)|(టూర్|గైడ్)\s*(చూపించు|ఓపెన్|$)/i.test(
        text
      )
    ) {
      window.dispatchEvent(new CustomEvent('stocksaathi-start-tour'));
      const dest = 'Overview';
      if (onNavigate) onNavigate(dest);
      else if (setActivePage) setActivePage(dest);
      return dest;
    }

    // Business Check / Detective
    if (
      /(business detective|detective|business check|store health|जांच|डिटेक्टिव|తనిఖీ|డిటెక్టివ్)/i.test(
        text
      )
    ) {
      const dest = 'Business Detective';
      if (onNavigate) onNavigate(dest);
      else if (setActivePage) setActivePage(dest);
      return dest;
    }

    // Demand Radar / Sales Trends
    if (
      /(demand|radar|trends|sales trends|रुझान|ट्रेन्ड्स|ట్రెండ్స్|అమ్మకాల ట్రెండ్స్)/i.test(
        text
      )
    ) {
      const dest = 'Demand Radar';
      if (onNavigate) onNavigate(dest);
      else if (setActivePage) setActivePage(dest);
      return dest;
    }

    // Business Planner / What-If Simulator
    if (
      /(what-if|simulator|planner|business planner|व्यापार योजना|सिमुलेटर|ప్లానర్|వ్యాపార ప్రణాళిక)/i.test(
        text
      )
    ) {
      const dest = 'What-If Simulator';
      if (onNavigate) onNavigate(dest);
      else if (setActivePage) setActivePage(dest);
      return dest;
    }

    // Branch / Locations / Godown / Storage Zones
    if (
      /(open|go to|show|take me to|navigate to|^)\s*(branch|branches|locations?|godown|warehouse|storage)\b|(शाखा|गोदाम|स्टोरेज)\s*(खोल|दिखा|$)|(బ్రాంచ్|గోడౌన్|నిల్వ)\s*(చూపించు|ఓపెన్|$)/i.test(
        text
      )
    ) {
      const dest = 'Branch Operations';
      if (onNavigate) onNavigate(dest);
      else if (setActivePage) setActivePage(dest);
      return dest;
    }

    // Settings
    if (
      /(open|go to|show|take me to|navigate to)\s+(settings?|profile|store settings)|(सेटिंग्स|प्रोफाइल)|(సెట్టింగ్స్|ప్రొఫైల్)/i.test(
        text
      )
    ) {
      const dest = 'Settings';
      if (onNavigate) onNavigate(dest);
      else if (setActivePage) setActivePage(dest);
      return dest;
    }

    return null;
  }, [onNavigate, setActivePage]);

  // UNIFIED COMMAND PROCESSING PIPELINE (Typed & Spoken)
  const handleExecuteCommand = useCallback(async (commandText) => {
    if (!commandText || !commandText.trim()) return;
    const text = commandText.trim();
    setInputText('');
    stopActiveSpeech();

    // Append user message
    const userMsg = {
      role: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setVoiceState('PROCESSING');
    setStatusMessage('Processing your business command...');

    // 1. FAST-PATH: Deterministic Semantic Navigation Check
    const navigatedPage = checkSemanticNavigation(text);
    if (navigatedPage) {
      const replyText = `Opening ${navigatedPage}.`;
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: replyText,
          status: 'completed',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      speakText(replyText);
      return;
    }

    // 2. BACKEND QUERY PIPELINE
    try {
      const response = await sendVoiceQuery({
        transcript: text,
        message: text,
        clientContext: { activePage },
        language: lang,
      });

      // Server-side navigation intent execution
      if (response.intent === 'navigation' && response.destination) {
        if (onNavigate) onNavigate(response.destination);
        else if (setActivePage) setActivePage(response.destination);
      }

      // Voice draft billing execution
      if (response.intent === 'billing_draft' && response.draftBill) {
        window.__STOCKSAATHI_PENDING_DRAFT_BILL = response.draftBill;
        try {
          sessionStorage.setItem('stocksaathi_draft_bill', JSON.stringify(response.draftBill));
        } catch (_) {}
        window.dispatchEvent(
          new CustomEvent('stocksaathi-load-draft-bill', {
            detail: response.draftBill,
          })
        );
        if (onNavigate) onNavigate('Sales & POS');
        else if (setActivePage) setActivePage('Sales & POS');
      }

      const replyText = response.answer || response.message || 'Operation processed.';
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      // Handle confirmation gating
      if (
        (response.status === 'awaiting_confirmation' || response.status === 'confirmation_needed') &&
        (response.pendingActionId || response.confirmationToken)
      ) {
        setPendingConfirmation({
          token: response.pendingActionId || response.confirmationToken,
          summary: response.summary || response.actionSummary || replyText,
          actionType: response.actionType,
        });
      } else {
        setPendingConfirmation(null);
      }

      // Voice action audit receipt
      if (response.receipt) {
        setLatestReceipt(response.receipt);
      } else if (response.status === 'success' && response.data?.stockBefore !== undefined) {
        setLatestReceipt({
          action: response.actionType || 'Stock Operation',
          productName: response.data.productName || 'Product',
          quantity: response.data.quantity,
          unit: response.data.unit || 'unit',
          previousStock: response.data.stockBefore,
          newStock: response.data.stockAfter,
          transactionId: response.data.transactionId,
          timestamp: new Date().toISOString(),
        });
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: replyText,
          status: response.status,
          receipt: response.receipt,
          timestamp: timeStr,
        },
      ]);

      speakText(replyText);
      if (onDataUpdated) onDataUpdated();
    } catch (err) {
      console.error('Voice assistant command error:', err);
      const errMsg = err.message || 'Sorry, I could not complete that request.';
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: errMsg,
          isError: true,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      speakText(errMsg);
    }
  }, [activePage, checkSemanticNavigation, lang, onDataUpdated, onNavigate, setActivePage, speakText, stopActiveSpeech]);

  // STOP RECORDING & EXECUTE PIPELINE
  const stopRecordingAndProcess = useCallback(async () => {
    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current);
      silenceTimeoutRef.current = null;
    }
    if (maxRecordingTimerRef.current) {
      clearTimeout(maxRecordingTimerRef.current);
      maxRecordingTimerRef.current = null;
    }

    // Stop speech recognition preview
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (_) {}
      recognitionRef.current = null;
    }

    const capturedFromSpeechAPI = (lastTranscriptRef.current || '').trim();

    // If live speech recognition already captured text, execute immediately
    if (capturedFromSpeechAPI) {
      lastTranscriptRef.current = '';
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        try {
          mediaRecorderRef.current.stop();
        } catch (_) {}
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      }
      setVoiceState('PROCESSING');
      setStatusMessage('Processing your spoken command...');
      handleExecuteCommand(capturedFromSpeechAPI);
      return;
    }

    // Otherwise, stop MediaRecorder and transcribe audio via backend Whisper
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      setVoiceState('PROCESSING');
      setStatusMessage('Transcribing audio via Whisper AI...');
      mediaRecorderRef.current.stop();
      return;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setVoiceState('IDLE');
    setStatusMessage('');
  }, [handleExecuteCommand]);

  // STABLE HYBRID MICROPHONE PIPELINE (MediaRecorder + Whisper + Live Preview)
  const toggleListening = useCallback(async () => {
    // If currently listening, clicking again STOPS and executes
    if (voiceState === 'LISTENING' || voiceState === 'REQUESTING_PERMISSION') {
      stopRecordingAndProcess();
      return;
    }

    // Stop active audio output if speaking
    stopActiveSpeech();
    lastTranscriptRef.current = '';
    audioChunksRef.current = [];

    const thisSessionId = activeSessionIdRef.current + 1;
    activeSessionIdRef.current = thisSessionId;

    try {
      setVoiceState('REQUESTING_PERMISSION');
      setStatusMessage('Connecting to microphone...');

      // 1. Request microphone access natively
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Microphone access is not supported by your browser.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (activeSessionIdRef.current !== thisSessionId) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      mediaStreamRef.current = stream;
      voicePlayback.registerMediaStream(stream);

      // 2. Start MediaRecorder
      let mimeType = 'audio/webm';
      if (!MediaRecorder.isTypeSupported('audio/webm')) {
        mimeType = MediaRecorder.isTypeSupported('audio/ogg') ? 'audio/ogg' : '';
      }

      const mediaRecorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
        }

        // If SpeechRecognition already handled this, return
        if (lastTranscriptRef.current) {
          const text = lastTranscriptRef.current;
          lastTranscriptRef.current = '';
          handleExecuteCommand(text);
          return;
        }

        const audioBlob = new Blob(audioChunksRef.current, {
          type: mediaRecorder.mimeType || 'audio/webm',
        });
        audioChunksRef.current = [];

        if (audioBlob.size < 500) {
          setVoiceState('IDLE');
          setStatusMessage('No speech was detected. Tap mic to try again.');
          return;
        }

        try {
          setStatusMessage('Recognizing your speech...');
          const formData = new FormData();
          formData.append('audio_file', audioBlob, 'recording.webm');
          const sttRes = await sendVoiceSTT(formData);
          if (sttRes?.configured === false) {
            setVoiceState('IDLE');
            setStatusMessage('Voice AI recognition is not configured on backend. You can type your command below.');
            return;
          }
          const transcript = sttRes?.transcript || sttRes?.data?.transcript || '';
          if (transcript.trim()) {
            setInputText(transcript.trim());
            handleExecuteCommand(transcript.trim());
          } else {
            setVoiceState('IDLE');
            setStatusMessage('No speech was detected. Tap mic to try again.');
          }
        } catch (sttErr) {
          console.warn('Backend STT notice:', sttErr.message);
          setVoiceState('IDLE');
          const isNotConfigured = sttErr?.message?.includes('not configured') || sttErr?.message?.includes('503');
          setStatusMessage(
            isNotConfigured
              ? 'Voice API key is not configured on backend. You can type below instead.'
              : 'Could not transcribe audio. You can type below instead.'
          );
        }
      };

      mediaRecorder.start(250);
      setVoiceState('LISTENING');
      setStatusMessage('Listening to your speech... Speak now.');

      // 3. Simultaneously start SpeechRecognition if available for instant live typing preview
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        try {
          const recognition = new SpeechRecognition();
          recognition.continuous = true;
          recognition.interimResults = true;
          const langMap = { en: 'en-IN', hi: 'hi-IN', te: 'te-IN' };
          recognition.lang = langMap[lang] || 'en-IN';

          recognition.onresult = (event) => {
            if (activeSessionIdRef.current !== thisSessionId) return;
            let accumulated = '';
            for (let i = 0; i < event.results.length; ++i) {
              accumulated += event.results[i][0].transcript;
            }
            const clean = accumulated.trim();
            if (clean) {
              lastTranscriptRef.current = clean;
              setInputText(clean);
              setStatusMessage(`Heard: "${clean}"`);

              // Debounce: allow natural Kirana speech pause (3.5s) before auto-finalizing
              if (silenceTimeoutRef.current) clearTimeout(silenceTimeoutRef.current);
              if (clean.length > 4) {
                silenceTimeoutRef.current = setTimeout(() => {
                  if (activeSessionIdRef.current === thisSessionId) {
                    stopRecordingAndProcess();
                  }
                }, 3500);
              }
            }
          };

          recognition.onerror = (e) => {
            console.warn('SpeechRecognition note:', e?.error);
            // Non-fatal: MediaRecorder will transcribe audio via backend Whisper!
          };

          recognition.onend = () => {
            // Non-fatal: do not abort session
          };

          recognitionRef.current = recognition;
          voicePlayback.registerRecognition(recognition);
          recognition.start();
        } catch (_) {}
      }

      // Max safety timeout: 20 seconds
      if (maxRecordingTimerRef.current) clearTimeout(maxRecordingTimerRef.current);
      maxRecordingTimerRef.current = setTimeout(() => {
        if (activeSessionIdRef.current === thisSessionId && voiceState === 'LISTENING') {
          stopRecordingAndProcess();
        }
      }, 20000);
    } catch (err) {
      if (activeSessionIdRef.current !== thisSessionId) return;
      console.warn('Microphone error:', err);
      setVoiceState('ERROR');
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setStatusMessage('Microphone permission was denied. Please allow microphone in your browser URL bar.');
      } else {
        setStatusMessage('Unable to access microphone. Please type your command below.');
      }
    }
  }, [handleExecuteCommand, lang, stopActiveSpeech, stopRecordingAndProcess, voiceState]);

  const handleConfirmAction = async (confirmed) => {
    if (!pendingConfirmation?.token) return;
    const token = pendingConfirmation.token;
    setPendingConfirmation(null);
    setVoiceState('PROCESSING');

    try {
      const res = await confirmVoiceAction({
        confirmationToken: token,
        confirmed,
      });

      const replyText = res.answer || (confirmed ? 'Action confirmed and applied.' : 'Action cancelled.');
      if (res.receipt) {
        setLatestReceipt(res.receipt);
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: replyText,
          receipt: res.receipt,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);

      speakText(replyText);
      if (onDataUpdated) onDataUpdated();
    } catch (err) {
      const errMsg = err.message || 'Failed to process confirmation.';
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: errMsg,
          isError: true,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setVoiceState('IDLE');
    }
  };

  const handleUndoTransaction = async (txId) => {
    if (!txId) return;
    setUndoLoading(true);
    try {
      const result = await undoInventoryTransaction(txId);
      const undoMsg = `Reversed: ${result.reversal?.productName || 'Stock change'} has been restored to previous quantity.`;
      setLatestReceipt(null);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: undoMsg,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      speakText(undoMsg);
      if (onDataUpdated) onDataUpdated();
    } catch (err) {
      alert(err.message || 'Unable to undo transaction.');
    } finally {
      setUndoLoading(false);
    }
  };

  return (
    <>
      {/* FLOATING ACTION TRIGGER */}
      {!isOpen && (
        <motion.button
          className="ss-voice-fab"
          data-tour="voice-fab"
          onClick={handleOpenAssistant}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          aria-label="Open AI Voice Assistant"
          title="StockSaathi AI Voice Assistant"
        >
          <div className={`fab-pulse ${isListening ? 'active-pulse' : ''}`} />
          <div className="fab-icon-wrap">
            <Mic size={24} />
          </div>
          <span className="fab-label">
            {isListening ? 'Listening...' : isProcessing ? 'Thinking...' : 'Voice AI'}
          </span>
        </motion.button>
      )}

      {/* VOICE DRAWER / BOTTOM SHEET */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="ss-voice-drawer"
            initial={{ opacity: 0, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.96 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            {/* DRAWER HEADER */}
            <div className="voice-drawer-header">
              <div className="drawer-title-wrap">
                <div className="drawer-icon-mark">
                  <Sparkles size={16} />
                </div>
                <div>
                  <h3 className="drawer-title">StockSaathi Voice AI</h3>
                  <div className="drawer-subtitle">
                    {isListening
                      ? 'Listening to speech...'
                      : isSpeaking
                      ? 'Speaking response...'
                      : isProcessing
                      ? 'Processing business command...'
                      : 'Kirana Voice Assistant'}
                  </div>
                </div>
              </div>

              <div className="drawer-header-actions">
                <button
                  type="button"
                  className="drawer-action-btn"
                  onClick={() => voicePlayback.toggleMute()}
                  title={audioMuted ? 'Unmute Voice' : 'Mute Voice'}
                >
                  {audioMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                </button>
                <button
                  type="button"
                  className="drawer-action-btn"
                  onClick={handleCloseAssistant}
                  title="Close Assistant"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* MESSAGES SCROLL AREA */}
            <div className="voice-drawer-messages">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`voice-chat-bubble ${
                    m.role === 'user' ? 'bubble-user' : 'bubble-assistant'
                  } ${m.isError ? 'bubble-error' : ''}`}
                >
                  <div className="bubble-content">{m.text}</div>
                  <div className="bubble-meta">
                    <span>{m.timestamp}</span>
                    {m.role === 'assistant' && (
                      <button
                        type="button"
                        onClick={() => speakText(m.text)}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: '2px 6px',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          color: '#C6A76A',
                          marginLeft: '8px',
                          fontSize: '11px',
                          borderRadius: '4px',
                        }}
                        title="Replay Voice Audio"
                        aria-label="Replay voice audio"
                      >
                        <Volume2 size={13} />
                        <span>Listen</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {/* CONFIRMATION GATE CARD */}
              {pendingConfirmation && (
                <div className="voice-confirm-card">
                  <div className="confirm-header">
                    <HelpCircle size={18} color="#C6A76A" />
                    <strong>Confirmation Required</strong>
                  </div>
                  <p className="confirm-summary">{pendingConfirmation.summary}</p>
                  <div className="confirm-actions">
                    <button
                      type="button"
                      className="confirm-btn confirm-yes"
                      onClick={() => handleConfirmAction(true)}
                      disabled={isProcessing}
                    >
                      <CheckCircle2 size={15} /> Yes, Confirm
                    </button>
                    <button
                      type="button"
                      className="confirm-btn confirm-no"
                      onClick={() => handleConfirmAction(false)}
                      disabled={isProcessing}
                    >
                      <X size={15} /> Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* VOICE ACTION RECEIPT CARD */}
              {latestReceipt && (
                <div className="voice-receipt-card">
                  <div className="receipt-header">
                    <span className="receipt-badge">
                      <CheckCircle2 size={12} /> {latestReceipt.action || 'Stock Updated'}
                    </span>
                    <span className="receipt-time">
                      <Clock size={11} />{' '}
                      {new Date(latestReceipt.timestamp || Date.now()).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <div className="receipt-item-title">
                    {latestReceipt.productName}
                  </div>

                  <div className="receipt-metrics-grid">
                    <div className="receipt-metric">
                      <span className="receipt-metric-label">Change</span>
                      <strong className="receipt-metric-val">
                        {latestReceipt.quantity > 0 ? `+${latestReceipt.quantity}` : latestReceipt.quantity}{' '}
                        {latestReceipt.unit}
                      </strong>
                    </div>
                    {latestReceipt.previousStock !== undefined && (
                      <div className="receipt-metric">
                        <span className="receipt-metric-label">Previous</span>
                        <span className="receipt-metric-val">{latestReceipt.previousStock}</span>
                      </div>
                    )}
                    {latestReceipt.newStock !== undefined && (
                      <div className="receipt-metric">
                        <span className="receipt-metric-label">New Stock</span>
                        <strong className="receipt-metric-val receipt-metric-highlight">
                          {latestReceipt.newStock}
                        </strong>
                      </div>
                    )}
                  </div>

                  {latestReceipt.transactionId && (
                    <div className="receipt-footer">
                      <span className="receipt-tx-id">
                        ID: {String(latestReceipt.transactionId).slice(-6).toUpperCase()}
                      </span>
                      <button
                        type="button"
                        className="receipt-undo-btn"
                        onClick={() => handleUndoTransaction(latestReceipt.transactionId)}
                        disabled={undoLoading}
                      >
                        <RotateCcw size={12} /> {undoLoading ? 'Reversing...' : 'Undo'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* QUICK SHORTCUT PILLS */}
            <div className="voice-drawer-shortcuts">
              <span className="shortcuts-label">Try speaking:</span>
              <div className="shortcuts-scroll">
                {QUICK_COMMANDS.map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    className="shortcut-chip"
                    onClick={() => handleExecuteCommand(cmd)}
                  >
                    {cmd}
                  </button>
                ))}
              </div>
            </div>

            {/* INPUT CONTROLS */}
            <div className="voice-drawer-footer">
              <button
                type="button"
                className={`voice-mic-btn ${isListening ? 'mic-listening' : ''}`}
                onClick={toggleListening}
                title={isListening ? 'Stop listening' : 'Start voice input'}
              >
                {isListening ? <MicOff size={20} /> : <Mic size={20} />}
              </button>

              <form
                className="voice-input-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleExecuteCommand(inputText);
                }}
              >
                <input
                  type="text"
                  placeholder="Speak or type business command..."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  disabled={isProcessing}
                />
                <button
                  type="submit"
                  className="voice-send-btn"
                  disabled={!inputText.trim() || isProcessing}
                  title="Send command"
                >
                  <Send size={16} />
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
