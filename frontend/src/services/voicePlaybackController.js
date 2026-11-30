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
   * Speaks text using external TTS with automatic browser SpeechSynthesis fallback.
   * Cleans text using prepareTextForSpeech and guarantees that muted sessions
   * or closed sessions never play audio.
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

    // 1. Attempt External TTS (Timbre / Gnani / AI TTS)
    try {
      const ttsRes = await sendVoiceTTS(speechText, voiceLang, speaker);

      // Async Race Condition Check: was session cancelled or muted while network request was pending?
      if (!this.isSessionActive(currentSessionId) || this.isMuted || !this.voicePanelOpen) {
        this.isSpeaking = false;
        this.notify();
        return false;
      }

      if (ttsRes?.audioBase64 || ttsRes?.audio) {
        const audioSource = ttsRes.audioBase64
          ? `data:audio/wav;base64,${ttsRes.audioBase64}`
          : `data:${ttsRes.contentType || 'audio/mpeg'};base64,${ttsRes.audio}`;

        const audio = new Audio(audioSource);
        this.activeAudio = audio;

        return await new Promise((resolve) => {
          audio.onended = () => {
            if (this.activeAudio === audio) {
              this.activeAudio = null;
              this.isSpeaking = false;
              this.notify();
            }
            resolve(true);
          };

          audio.onerror = () => {
            if (this.activeAudio === audio) {
              this.activeAudio = null;
            }
            // Fall back to browser speech synthesis
            this.fallbackBrowserTTS(speechText, voiceLang, currentSessionId).then(resolve);
          };

          audio.play().catch(() => {
            this.fallbackBrowserTTS(speechText, voiceLang, currentSessionId).then(resolve);
          });
        });
      }
    } catch (_) {
      // External TTS error -> fallback
    }

    // 2. Fallback to Browser SpeechSynthesis
    return await this.fallbackBrowserTTS(speechText, voiceLang, currentSessionId);
  }

  fallbackBrowserTTS(speechText, voiceLang, sessionId) {
    return new Promise((resolve) => {
      if (
        !this.isSessionActive(sessionId) ||
        this.isMuted ||
        !this.voicePanelOpen ||
        typeof window === 'undefined' ||
        !('speechSynthesis' in window)
      ) {
        this.isSpeaking = false;
        this.notify();
        resolve(false);
        return;
      }

      this.stopAllAudio();
      const utterance = new SpeechSynthesisUtterance(speechText);
      utterance.lang = voiceLang;
      utterance.rate = 1.0;
      this.activeUtterance = utterance;
      this.isSpeaking = true;
      this.notify();

      utterance.onend = () => {
        if (this.activeUtterance === utterance) {
          this.activeUtterance = null;
          this.isSpeaking = false;
          this.notify();
        }
        resolve(true);
      };

      utterance.onerror = () => {
        if (this.activeUtterance === utterance) {
          this.activeUtterance = null;
          this.isSpeaking = false;
          this.notify();
        }
        resolve(false);
      };

      try {
        window.speechSynthesis.speak(utterance);
      } catch (_) {
        this.isSpeaking = false;
        this.notify();
        resolve(false);
      }
    });
  }
}

export const voicePlayback = new VoicePlaybackController();
