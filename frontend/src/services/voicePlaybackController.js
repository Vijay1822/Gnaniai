/**
 * StockSaathi Voice Playback Controller & Speech Sanitization Pipeline
 * 
 * Provides:
 * 1. prepareTextForSpeech(text) - Strict markdown & symbol cleaner converting text to natural spoken words.
 * 2. voicePlaybackController - Centralized audio lifecycle manager handling mute, play, stop, active session gating, and microphone release.
 */

import { sendVoiceTTS } from './api';
import { prepareTextForSpeech } from '../utils/speechSanitizer';

export { prepareTextForSpeech };

function base64ToBlob(base64Data, contentType = 'audio/mpeg') {
  try {
    const cleanB64 = base64Data.replace(/[\r\n\s]/g, '');
    const byteCharacters = atob(cleanB64);
    const sliceSize = 1024;
    const byteArrays = [];
    for (let offset = 0; offset < byteCharacters.length; offset += sliceSize) {
      const slice = byteCharacters.slice(offset, offset + sliceSize);
      const byteNumbers = new Uint8Array(slice.length);
      for (let i = 0; i < slice.length; i++) {
        byteNumbers[i] = slice.charCodeAt(i);
      }
      byteArrays.push(byteNumbers);
    }
    return new Blob(byteArrays, { type: contentType });
  } catch (e) {
    console.warn('[VoicePlayback] base64ToBlob failed:', e);
    return null;
  }
}

/**
 * Centralized Audio & Voice Lifecycle Manager
 */
class VoicePlaybackController {
  constructor() {
    this.isMuted = typeof window !== 'undefined' && localStorage.getItem('ss_voice_muted') === 'true';
    this.isSpeaking = false;
    this.isListening = false;
    this.voicePanelOpen = false;

    this.activeSessionId = 1;
    this.activeAudio = null;
    this.activeUtterance = null;
    this.activeMediaStream = null;
    this.activeRecognition = null;
    this.subscribers = new Set();

    this.initVoices();
  }

  initVoices() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.getVoices();
        if (window.speechSynthesis.onvoiceschanged !== undefined) {
          window.speechSynthesis.onvoiceschanged = () => {
            try { window.speechSynthesis.getVoices(); } catch (_) {}
          };
        }
      } catch (_) {}
    }
  }

  subscribe(callback) {
    this.subscribers.add(callback);
    return () => this.subscribers.delete(callback);
  }

  notify() {
    const state = this.getState();
    this.subscribers.forEach((cb) => {
      try {
        cb(state);
      } catch (e) {
        console.warn('Voice subscriber error:', e);
      }
    });
  }

  getState() {
    return {
      isMuted: this.isMuted,
      isSpeaking: this.isSpeaking,
      isListening: this.isListening,
      voicePanelOpen: this.voicePanelOpen,
      activeSessionId: this.activeSessionId,
    };
  }

  setPanelOpen(open) {
    this.voicePanelOpen = open;
    if (!open) {
      // Terminate voice session completely when panel is closed
      this.terminateSession();
    } else {
      this.startNewSession();
    }
    this.notify();
  }

  setMuted(muted) {
    this.isMuted = Boolean(muted);
    try {
      localStorage.setItem('ss_voice_muted', String(this.isMuted));
    } catch (_) {}

    if (this.isMuted) {
      // Immediately stop all speech, clear queue, and invalidate pending async speech
      this.stopAllAudio();
      this.activeSessionId += 1;
    }
    this.notify();
  }

  toggleMute() {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  startNewSession() {
    this.stopAllAudio();
    this.activeSessionId += 1;
    this.isSpeaking = false;
    this.notify();
    return this.activeSessionId;
  }

  /**
   * Completely terminates active voice session, stopping speech, mic, recognition,
   * and invalidating pending async network/TTS callbacks.
   */
  terminateSession() {
    this.activeSessionId += 1;
    this.stopAllAudio();
    this.stopMicrophone();
    this.stopRecognition();
    this.isSpeaking = false;
    this.isListening = false;
    this.notify();
  }

  stopAllAudio() {
    // 1. Stop active HTMLAudioElement
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
        this.activeAudio.src = '';
      } catch (_) {}
      this.activeAudio = null;
    }

    // 2. Stop browser SpeechSynthesis
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    this.activeUtterance = null;
    this.isSpeaking = false;
  }

  stopMicrophone() {
    if (this.activeMediaStream) {
      try {
        this.activeMediaStream.getTracks().forEach((track) => {
          track.stop();
        });
      } catch (_) {}
      this.activeMediaStream = null;
    }
  }

  stopRecognition() {
    if (this.activeRecognition) {
      try {
        this.activeRecognition.abort();
      } catch (_) {}
      this.activeRecognition = null;
    }
    this.isListening = false;
  }

  registerMediaStream(stream) {
    this.activeMediaStream = stream;
    this.isListening = true;
    this.notify();
  }

  registerRecognition(rec) {
    this.activeRecognition = rec;
  }

  isSessionActive(sessionId) {
    return this.activeSessionId === sessionId;
  }

  /**
   * Speaks text using external neural TTS (Gnani / Vachana) with rock-solid browser SpeechSynthesis fallback.
   * Cleans text using prepareTextForSpeech and respects mute and active session state.
   */
  async speak(text, { lang = 'en', speaker = 'Shivani' } = {}) {
    if (this.isMuted || !text) {
      this.isSpeaking = false;
      this.notify();
      return false;
    }

    // Clean text: strip markdown symbols, format currency and units
    const speechText = prepareTextForSpeech(text);
    if (!speechText) {
      this.isSpeaking = false;
      this.notify();
      return false;
    }

    const currentSessionId = this.activeSessionId;
    this.stopAllAudio();
    this.isSpeaking = true;
    this.notify();

    // Map language code
    const langMap = { en: 'en-IN', hi: 'hi-IN', te: 'te-IN' };
    const voiceLang = langMap[lang] || 'en-IN';

    // 1. Attempt External Neural TTS (Gnani / Vachana / Timbre)
    try {
      const ttsRes = await sendVoiceTTS(speechText, voiceLang, speaker);

      // Async Race Condition Check: was session cancelled or muted while network request was pending?
      if (!this.isSessionActive(currentSessionId) || this.isMuted) {
        this.isSpeaking = false;
        this.notify();
        return false;
      }

      if (ttsRes?.audioBase64 || ttsRes?.audio) {
        const rawAudio = ttsRes.audioBase64 || ttsRes.audio;
        const mime = ttsRes.contentType || (ttsRes.audioBase64 ? 'audio/wav' : 'audio/mpeg');
        const blob = base64ToBlob(rawAudio, mime);
        const audioSource = blob ? URL.createObjectURL(blob) : `data:${mime};base64,${rawAudio}`;

        const audio = new Audio();
        audio.src = audioSource;
        audio.volume = 1.0;
        audio.preload = 'auto';
        this.activeAudio = audio;

        const played = await new Promise((resolve) => {
          let finished = false;
          const cleanup = () => {
            if (finished) return;
            finished = true;
            if (blob && audioSource.startsWith('blob:')) {
              try { URL.revokeObjectURL(audioSource); } catch (_) {}
            }
            if (this.activeAudio === audio) {
              this.activeAudio = null;
              this.isSpeaking = false;
              this.notify();
            }
          };

          audio.onended = () => {
            cleanup();
            resolve(true);
          };

          audio.onerror = (e) => {
            console.warn('[VoicePlayback] Audio element error, falling back to Web Speech:', e);
            cleanup();
            resolve(false);
          };

          audio.play()
            .then(() => {
              // Playback started successfully
            })
            .catch((err) => {
              console.warn('[VoicePlayback] Audio play rejected (autoplay policy), falling back:', err?.message);
              cleanup();
              resolve(false);
            });
        });

        if (played) return true;
      }
    } catch (err) {
      console.warn('[VoicePlayback] External TTS failed, attempting browser fallback:', err?.message);
    }

    // 2. Fallback to Browser SpeechSynthesis with Chromium unfreezing & voice matching
    return await this.fallbackBrowserTTS(speechText, voiceLang, currentSessionId);
  }

  /**
   * Browser SpeechSynthesis fallback engineered to work reliably on Chrome, Edge, Safari, Firefox, and Windows/Mac/Android.
   */
  async fallbackBrowserTTS(speechText, voiceLang, sessionId) {
    if (
      !this.isSessionActive(sessionId) ||
      this.isMuted ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      this.isSpeaking = false;
      this.notify();
      return false;
    }

    // If speech synthesis is actively speaking, cancel previous utterance
    if (window.speechSynthesis.speaking) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }

    // Unpause synthesis queue if Chromium put it in a paused/frozen state
    if (window.speechSynthesis.paused) {
      try {
        window.speechSynthesis.resume();
      } catch (_) {}
    }

    if (!this.isSessionActive(sessionId) || this.isMuted) {
      this.isSpeaking = false;
      this.notify();
      return false;
    }

    return new Promise((resolve) => {
      try {
        // Resolve best available system voice
        const voices = window.speechSynthesis.getVoices() || [];
        const langPrefix = (voiceLang || 'en').split('-')[0].toLowerCase();

        let matchedVoice = null;
        if (voices.length > 0) {
          // 1. Exact match e.g. 'en-IN', 'hi-IN', 'te-IN'
          matchedVoice = voices.find(
            (v) => v.lang && v.lang.toLowerCase() === voiceLang.toLowerCase()
          );
          // 2. Language prefix match e.g. 'en-US', 'en-GB'
          if (!matchedVoice) {
            matchedVoice = voices.find(
              (v) => v.lang && v.lang.toLowerCase().startsWith(langPrefix)
            );
          }
          // 3. Natural / Microsoft / Google preferred voice
          if (!matchedVoice && langPrefix === 'en') {
            matchedVoice = voices.find(
              (v) =>
                v.name &&
                (v.name.includes('Natural') ||
                  v.name.includes('Google') ||
                  v.name.includes('David') ||
                  v.name.includes('Zira') ||
                  v.name.includes('English'))
            );
          }
          // 4. Default voice
          if (!matchedVoice) {
            matchedVoice = voices.find((v) => v.default) || voices[0];
          }
        }

        const utterance = new SpeechSynthesisUtterance(speechText);
        if (matchedVoice) {
          utterance.voice = matchedVoice;
          utterance.lang = matchedVoice.lang;
        } else {
          utterance.lang = langPrefix === 'en' ? 'en-US' : voiceLang;
        }

        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;

        this.activeUtterance = utterance;
        window.__stocksaathi_active_utterance = utterance;
        this.isSpeaking = true;
        this.notify();

        let finished = false;
        const cleanup = () => {
          if (finished) return;
          finished = true;
          clearInterval(watchdogInterval);
          clearTimeout(fallbackTimeout);
          if (this.activeUtterance === utterance) {
            this.activeUtterance = null;
            this.isSpeaking = false;
            this.notify();
          }
          window.__stocksaathi_active_utterance = null;
        };

        // Chromium long-text watchdog: resume speech every 3 seconds if browser pauses automatically
        const watchdogInterval = setInterval(() => {
          if (window.speechSynthesis.speaking && window.speechSynthesis.paused) {
            try { window.speechSynthesis.resume(); } catch (_) {}
          }
        }, 3000);

        // Fallback safety timeout based on text length (approx 15 words per 5 seconds, min 10s)
        const estimatedSeconds = Math.max(10, Math.ceil(speechText.split(' ').length / 2));
        const fallbackTimeout = setTimeout(() => {
          console.warn('[VoicePlayback] SpeechSynthesis timeout reached, clearing state');
          cleanup();
          resolve(true);
        }, estimatedSeconds * 1000);

        utterance.onend = () => {
          cleanup();
          resolve(true);
        };

        utterance.onerror = (e) => {
          console.warn('[VoicePlayback] SpeechSynthesis error:', e);
          cleanup();
          resolve(false);
        };

        window.speechSynthesis.speak(utterance);
      } catch (err) {
        console.error('[VoicePlayback] SpeechSynthesis exception:', err);
        this.activeUtterance = null;
        this.isSpeaking = false;
        this.notify();
        resolve(false);
      }
    });
  }
}

export const voicePlayback = new VoicePlaybackController();
