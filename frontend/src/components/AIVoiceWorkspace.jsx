import { useState, useRef, useEffect } from 'react';
import {
  Mic,
  Square,
  Loader2,
  Sparkles,
  AudioLines,
  Send,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Undo2,
  Trash2,
  Volume2,
  VolumeX,
  HelpCircle,
} from 'lucide-react';
import {
  ensureBusinessInitialized,
  sendVoiceSTT,
  sendVoiceQuery,
  confirmVoiceAction,
  sendVoiceTTS,
  undoInventoryTransaction,
} from '../services/api';
import { voicePlayback, prepareTextForSpeech } from '../services/voicePlaybackController';

const convertToWav = async (audioBlob) => {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return audioBlob;
  const audioContext = new AudioContextClass();
  try {
    const audioBuffer = await audioContext.decodeAudioData(
      await audioBlob.arrayBuffer()
    );

    const sampleRate = audioBuffer.sampleRate;
    const channelCount = 1;
    const samples = audioBuffer.getChannelData(0);

    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);

    const writeString = (offset, text) => {
      for (let i = 0; i < text.length; i++) {
        view.setUint8(offset + i, text.charCodeAt(i));
      }
    };

    writeString(0, 'RIFF');
    view.setUint32(4, 36 + samples.length * 2, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, channelCount, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, samples.length * 2, true);

    let offset = 44;
    for (let i = 0; i < samples.length; i++) {
      const sample = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(
        offset,
        sample < 0 ? sample * 32768 : sample * 32767,
        true
      );
      offset += 2;
    }

    return new Blob([buffer], { type: 'audio/wav' });
  } finally {
    try {
      await audioContext.close();
    } catch (_) {}
  }
};

const cleanTextForSpeech = (text) => {
  if (!text) return '';
  return text
    .replace(/[#*`_~]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\|/g, ' ')
    .replace(/-{3,}/g, ' ')
    .replace(/₹/g, 'Rupees ')
    .replace(/\s+/g, ' ')
    .trim();
};

const QUICK_COMMANDS = [
  'Add 5 kg of Ashirvaad atta',
  'Add 100 pieces of Colgate toothpaste',
  'We sold 2 packets of Parle-G biscuits',
  'Which products are running low?',
  "Show today's sales",
  'Create a purchase order for 20 kg of sugar',
  'Undo my last stock update',
];

function AIVoiceWorkspace({ onNavigate }) {
  const [stage, setStage] = useState('idle'); // idle | recording | processing | awaiting_confirmation | needs_clarification | completed | error
  const [transcript, setTranscript] = useState('');
  const [textCommand, setTextCommand] = useState('');
  const [aiResponse, setAiResponse] = useState('');
  const [error, setError] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(voicePlayback.isMuted);

  const [pendingAction, setPendingAction] = useState(null);
  const [lastUndoableTxId, setLastUndoableTxId] = useState(null);
  const [history, setHistory] = useState([]);

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const activeAudioRef = useRef(null);
  const recognitionRef = useRef(null);
  const browserTranscriptRef = useRef('');

  useEffect(() => {
    ensureBusinessInitialized().catch((err) => {
      setError(err.message || 'Unable to connect to store session.');
    });

    return () => {
      voicePlayback.stopAllAudio();
    };
  }, []);

  useEffect(() => {
    return voicePlayback.subscribe((s) => {
      setIsSpeaking(s.isSpeaking);
      setIsMuted(s.isMuted);
    });
  }, []);

  const appendHistory = (role, text, statusBadge = '') => {
    setHistory((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role,
        text,
        statusBadge,
        time: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
    ]);
  };

  const handleSpeak = async (textOverride = '') => {
    const raw = textOverride || aiResponse;
    if (!raw) return;
    if (isMuted) {
      voicePlayback.setMuted(false);
      setIsMuted(false);
    }
    await voicePlayback.speak(raw, { lang: 'en' });
  };

  const applyBrainResult = async (result, userText) => {
    const answerText = result.answer || 'Done.';
    setAiResponse(answerText);

    if (result.status === 'awaiting_confirmation') {
      setPendingAction({
        pendingActionId: result.pendingActionId,
        type: 'confirm',
        summary: result.summary,
      });
      setLastUndoableTxId(null);
      setStage('awaiting_confirmation');
      appendHistory('assistant', answerText, 'Confirmation Needed');
    } else if (result.status === 'needs_clarification') {
      setPendingAction(
        result.pendingActionId
          ? {
              pendingActionId: result.pendingActionId,
              type: result.clarificationType || 'clarify',
              candidates: result.candidates || [],
            }
          : null
      );
      setLastUndoableTxId(null);
      setStage('needs_clarification');
      appendHistory('assistant', answerText, 'Clarification');
    } else if (result.status === 'cancelled') {
      setPendingAction(null);
      setStage('idle');
      appendHistory('assistant', answerText, 'Cancelled');
    } else if (result.status === 'error' || !result.success) {
      setPendingAction(null);
      setStage('error');
      setError(answerText);
      appendHistory('assistant', answerText, 'Failed');
    } else {
      setPendingAction(null);
      setLastUndoableTxId(result.undoableTransactionId || null);
      setStage('completed');
      appendHistory(
        'assistant',
        answerText,
        result.actionResult ? 'Executed' : 'Answered'
      );

      if (result.intent === 'billing_draft' && result.draftBill) {
        window.__STOCKSAATHI_PENDING_DRAFT_BILL = result.draftBill;
        try {
          sessionStorage.setItem('stocksaathi_draft_bill', JSON.stringify(result.draftBill));
        } catch (_) {}
        window.dispatchEvent(
          new CustomEvent('stocksaathi-load-draft-bill', {
            detail: result.draftBill,
          })
        );
        if (onNavigate) {
          setTimeout(() => onNavigate('Sales & POS'), 1200);
        }
      } else if (result.intent === 'navigation' && result.destination && onNavigate) {
        setTimeout(() => onNavigate(result.destination), 1000);
      }
    }

    await handleSpeak(answerText);
  };

  const submitCommandText = async (inputText, extraPayload = {}) => {
    const cleanInput = String(inputText || '').trim();
    if (!cleanInput && !extraPayload.selectedProductId && !extraPayload.confirmDecision) {
      return;
    }

    try {
      setError('');
      setStage('processing');
      if (cleanInput) {
        setTranscript(cleanInput);
        appendHistory('user', cleanInput);
      }

      const result = await sendVoiceQuery({
        transcript: cleanInput,
        pendingActionId: pendingAction?.pendingActionId || undefined,
        conversationHistory: history.slice(-6).map((h) => ({
          role: h.role,
          text: h.text,
        })),
        ...extraPayload,
      });

      await applyBrainResult(result, cleanInput);
    } catch (err) {
      setStage('error');
      setError(err.message || 'Unable to process voice command.');
    }
  };

  const handleConfirmDecision = async (decision) => {
    if (!pendingAction?.pendingActionId) return;
    try {
      setError('');
      setStage('processing');
      appendHistory(
        'user',
        decision === 'confirm' ? 'Confirmed action' : 'Cancelled action'
      );
      const result = await confirmVoiceAction({
        pendingActionId: pendingAction.pendingActionId,
        decision,
      });
      await applyBrainResult(result, decision);
    } catch (err) {
      setStage('error');
      setError(err.message || 'Failed to complete confirmation.');
    }
  };

  const handleSelectCandidate = async (candidate) => {
    if (!pendingAction?.pendingActionId) return;
    await submitCommandText(candidate.name, {
      selectedProductId: candidate._id,
    });
  };

  const handleQuickUndo = async () => {
    if (!lastUndoableTxId) return;
    try {
      setError('');
      setStage('processing');
      const res = await undoInventoryTransaction(
        lastUndoableTxId,
        'Quick Undo from Voice Workspace'
      );
      setLastUndoableTxId(null);
      setAiResponse(res.message);
      setStage('completed');
      appendHistory('assistant', res.message, 'Undone');
      await handleSpeak(res.message);
    } catch (err) {
      setStage('error');
      setError(err.message || 'Could not undo transaction.');
    }
  };

  const startRecording = async () => {
    try {
      setError('');
      browserTranscriptRef.current = '';

      // 1. Start browser-native SpeechRecognition for instant, client-side zero-key transcription
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        try {
          const rec = new SpeechRecognition();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = 'en-IN';
          rec.onresult = (event) => {
            let accumulated = '';
            for (let i = 0; i < event.results.length; i++) {
              accumulated += event.results[i][0].transcript;
            }
            const clean = accumulated.trim();
            if (clean) {
              browserTranscriptRef.current = clean;
              setTextCommand(clean);
            }
          };
          rec.onerror = (e) => {
            console.warn('Browser SpeechRecognition note:', e?.error);
            if (e?.error === 'not-allowed') {
              setError(
                'Microphone access was blocked or dismissed. Please click the lock/mic icon in your browser address bar to allow access, or type your command below.'
              );
            }
          };
          rec.start();
          recognitionRef.current = rec;
        } catch (speechErr) {
          console.warn('Browser speech recognition start note:', speechErr);
        }
      }

      // 2. Also start MediaRecorder for audio blob processing
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);

      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, {
          type: mediaRecorder.mimeType || 'audio/webm',
        });
        stream.getTracks().forEach((track) => track.stop());
        await processAudioBlob(audioBlob);
      };

      mediaRecorder.start(250);
      setStage('recording');
    } catch (err) {
      setStage('error');
      setError(
        'Microphone access is unavailable or denied. You can type your command below instead.'
      );
      console.error(err);
    }
  };

  const stopRecording = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch (_) {}
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && stage === 'recording') {
      mediaRecorderRef.current.stop();
      setStage('processing');
    }
  };

  const processAudioBlob = async (audioBlob) => {
    try {
      setError('');

      // Fast-path: If browser SpeechRecognition already captured live speech
      const localTranscript = browserTranscriptRef.current.trim();
      if (localTranscript) {
        browserTranscriptRef.current = '';
        await submitCommandText(localTranscript);
        return;
      }

      let blobToSend = audioBlob;
      let filename = 'recording.webm';
      try {
        blobToSend = await convertToWav(audioBlob);
        filename = 'recording.wav';
      } catch (wavErr) {
        console.warn('WAV conversion fallback to direct blob:', wavErr);
      }
      const formData = new FormData();
      formData.append('audio_file', blobToSend, filename);

      const sttData = await sendVoiceSTT(formData);
      if (sttData?.configured === false) {
        if (browserTranscriptRef.current.trim()) {
          const text = browserTranscriptRef.current.trim();
          browserTranscriptRef.current = '';
          await submitCommandText(text);
          return;
        }
        setStage('idle');
        setError('Voice recognition API key is not configured on backend. You can type your command below.');
        return;
      }

      const recognizedText =
        sttData?.data?.transcript ||
        sttData?.transcript ||
        sttData?.text ||
        sttData?.result?.transcript ||
        sttData?.results?.[0]?.transcript ||
        '';

      if (!recognizedText.trim()) {
        setStage('needs_clarification');
        setAiResponse('No speech detected. Please speak clearly and try again.');
        return;
      }

      await submitCommandText(recognizedText);
    } catch (err) {
      setStage('idle');
      const isUnconfigured = err?.message?.includes('not configured') || err?.message?.includes('503');
      setError(
        isUnconfigured
          ? 'Voice recognition API key is not configured on backend. You can type your command below.'
          : err.message || 'Voice processing failed.'
      );
    }
  };

  const stageLabel = {
    idle: 'Ready for voice or text command',
    recording: 'Listening to you… press Stop when done',
    processing: 'Understanding intent & updating store records…',
    awaiting_confirmation: 'Waiting for your confirmation',
    needs_clarification: 'Needs quick clarification',
    completed: 'Operation completed & verified in database',
    error: 'Action could not be completed',
  }[stage];

  return (
    <section className="voice-workspace">
      <div className="voice-ws-header">
        <div>
          <span className="inventory-eyebrow">
            STOCKSAATHI AI · VOICE-FIRST OPERATIONS
          </span>
          <h2>AI Voice Workspace</h2>
          <p>
            Operate inventory, sales bills, and purchase orders in English,
            Hindi, or Telugu.
          </p>
        </div>

        <div className={`voice-status-pill stage-${stage}`}>
          <span className="voice-status-dot" />
          {stageLabel}
        </div>
      </div>

      <div className="voice-ws-grid">
        {/* Main Voice & Action Panel */}
        <div className="voice-main-card">
          <div
            className={`voice-mic-circle ${
              stage === 'recording'
                ? 'is-recording'
                : stage === 'processing'
                ? 'is-processing'
                : ''
            }`}
          >
            {stage === 'processing' ? (
              <Loader2 size={34} className="voice-spin" />
            ) : stage === 'recording' ? (
              <AudioLines size={34} />
            ) : (
              <Mic size={34} />
            )}
          </div>

          <h3>
            {stage === 'recording'
              ? 'Listening…'
              : stage === 'processing'
              ? 'Processing Command…'
              : stage === 'awaiting_confirmation'
              ? 'Confirm Before Applying'
              : stage === 'needs_clarification'
              ? 'Need Quick Clarification'
              : 'Talk to StockSaathi'}
          </h3>

          <p className="voice-mic-hint">
            Speak naturally: e.g. "Add 5 kg of Ashirvaad atta" or "We sold 2
            packets of biscuits".
          </p>

          <button
            className={`voice-record-btn ${
              stage === 'recording' ? 'recording' : ''
            }`}
            onClick={stage === 'recording' ? stopRecording : startRecording}
            disabled={stage === 'processing'}
          >
            {stage === 'recording' ? (
              <>
                <Square size={17} />
                Stop Recording
              </>
            ) : stage === 'processing' ? (
              <>
                <Loader2 size={17} className="voice-spin" />
                Processing…
              </>
            ) : (
              <>
                <Mic size={17} />
                {pendingAction ? 'Speak Reply' : 'Start Recording'}
              </>
            )}
          </button>

          {/* Text input fallback */}
          <form
            className="voice-text-fallback"
            onSubmit={(e) => {
              e.preventDefault();
              if (!textCommand.trim() || stage === 'processing') return;
              const cmd = textCommand;
              setTextCommand('');
              submitCommandText(cmd);
            }}
          >
            <input
              type="text"
              value={textCommand}
              onChange={(e) => setTextCommand(e.target.value)}
              placeholder="Or type command / reply (English, Hindi, Telugu)..."
              disabled={stage === 'processing'}
            />
            <button
              type="submit"
              disabled={stage === 'processing' || !textCommand.trim()}
              title="Send command"
            >
              <Send size={16} />
              Run
            </button>
          </form>

          {/* Sample quick command chips */}
          <div className="voice-quick-chips">
            {QUICK_COMMANDS.map((cmd) => (
              <button
                key={cmd}
                type="button"
                disabled={stage === 'processing'}
                onClick={() => submitCommandText(cmd)}
              >
                {cmd}
              </button>
            ))}
          </div>

          {error && (
            <div className="voice-alert-banner error">
              <AlertTriangle size={17} />
              <span>{error}</span>
            </div>
          )}

          {/* Pending Confirmation Card */}
          {stage === 'awaiting_confirmation' && pendingAction && (
            <div className="voice-confirm-box">
              <div className="voice-confirm-title">
                <AlertTriangle size={18} />
                <strong>Confirm Action</strong>
              </div>
              <p>{pendingAction.summary}</p>
              <div className="voice-confirm-actions">
                <button
                  className="voice-btn-confirm"
                  onClick={() => handleConfirmDecision('confirm')}
                >
                  <CheckCircle2 size={16} />
                  Confirm & Execute
                </button>
                <button
                  className="voice-btn-cancel"
                  onClick={() => handleConfirmDecision('cancel')}
                >
                  <XCircle size={16} />
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Product Disambiguation / Reason Clarification */}
          {stage === 'needs_clarification' && pendingAction && (
            <div className="voice-clarify-box">
              <div className="voice-confirm-title">
                <HelpCircle size={18} />
                <strong>
                  {pendingAction.type === 'select_product'
                    ? 'Select Matching Product'
                    : 'Specify Reason'}
                </strong>
              </div>

              {pendingAction.type === 'select_product' &&
                pendingAction.candidates?.length > 0 && (
                  <div className="voice-candidate-list">
                    {pendingAction.candidates.map((cand) => (
                      <button
                        key={cand._id}
                        className="voice-candidate-btn"
                        onClick={() => handleSelectCandidate(cand)}
                      >
                        <strong>{cand.name}</strong>
                        <span>
                          {cand.currentStock} {cand.unit} in stock
                        </span>
                      </button>
                    ))}
                  </div>
                )}

              {pendingAction.type === 'provide_reason' && (
                <div className="voice-candidate-list">
                  {['Damaged stock', 'Expired items', 'Manual stock correction'].map(
                    (reason) => (
                      <button
                        key={reason}
                        className="voice-candidate-btn"
                        onClick={() => submitCommandText(reason)}
                      >
                        <strong>{reason}</strong>
                      </button>
                    )
                  )}
                </div>
              )}

              <div className="voice-confirm-actions">
                <button
                  className="voice-btn-cancel"
                  onClick={() => handleConfirmDecision('cancel')}
                >
                  <XCircle size={15} />
                  Cancel Clarification
                </button>
              </div>
            </div>
          )}

          {transcript && (
            <div className="voice-result-box">
              <div className="voice-result-label">
                <Sparkles size={15} />
                Recognized Input
              </div>
              <p>{transcript}</p>
            </div>
          )}

          {aiResponse && (
            <div className="voice-result-box ai-box">
              <div className="voice-result-head">
                <div className="voice-result-label">
                  <CheckCircle2 size={15} />
                  StockSaathi AI Response
                </div>
                <div className="voice-response-tools">
                  {lastUndoableTxId && (
                    <button
                      type="button"
                      className="voice-mini-btn undo"
                      onClick={handleQuickUndo}
                    >
                      <Undo2 size={14} />
                      Undo
                    </button>
                  )}
                  <button
                    type="button"
                    className={`voice-mini-btn ${isMuted ? 'muted' : ''}`}
                    onClick={() => {
                      const newMuted = voicePlayback.toggleMute();
                      setIsMuted(newMuted);
                    }}
                    title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
                  >
                    {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                    {isMuted ? 'Muted' : 'Mute'}
                  </button>
                  <button
                    type="button"
                    className={`voice-mini-btn ${isSpeaking ? 'speaking' : ''}`}
                    onClick={() => {
                      if (isSpeaking) {
                        voicePlayback.stopAllAudio();
                      } else {
                        handleSpeak(aiResponse);
                      }
                    }}
                    title={isSpeaking ? 'Click to stop speech' : 'Play aloud'}
                  >
                    {isSpeaking ? <Square size={14} /> : <Volume2 size={14} />}
                    {isSpeaking ? 'Speaking… (Stop)' : 'Speak'}
                  </button>
                </div>
              </div>
              <p style={{ whiteSpace: 'pre-line' }}>{aiResponse}</p>
            </div>
          )}
        </div>

        {/* Conversation History Panel */}
        <aside className="voice-history-card">
          <div className="voice-history-header">
            <div>
              <h3>Session Log</h3>
              <p>Audited voice & AI actions</p>
            </div>
            {history.length > 0 && (
              <button
                className="voice-clear-btn"
                onClick={() => {
                  setHistory([]);
                  setTranscript('');
                  setAiResponse('');
                  setError('');
                  setPendingAction(null);
                  setLastUndoableTxId(null);
                  setStage('idle');
                }}
              >
                <Trash2 size={14} />
                Clear
              </button>
            )}
          </div>

          <div className="voice-history-list">
            {history.length === 0 ? (
              <div className="voice-history-empty">
                <Mic size={24} />
                <p>Your voice commands and confirmations will appear here.</p>
              </div>
            ) : (
              history.map((item) => (
                <div
                  key={item.id}
                  className={`voice-history-item ${item.role}`}
                >
                  <div className="voice-history-meta">
                    <span>{item.role === 'user' ? 'You' : 'StockSaathi AI'}</span>
                    <span>
                      {item.statusBadge ? `${item.statusBadge} · ` : ''}
                      {item.time}
                    </span>
                  </div>
                  <p>{item.text}</p>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}

export default AIVoiceWorkspace;
