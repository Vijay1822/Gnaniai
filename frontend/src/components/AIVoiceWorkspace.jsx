import { useState, useRef } from 'react';
import { Mic, Square, Loader2, Sparkles, AudioLines } from 'lucide-react';

const convertToWav = async (audioBlob) => {
  const audioContext = new AudioContext();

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

  await audioContext.close();

  return new Blob([buffer], { type: 'audio/wav' });
};

function AIVoiceWorkspace() {
    const [ttsText, setTtsText] = useState('');
const [isSpeaking, setIsSpeaking] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState('');

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const startRecording = async () => {
    try {
      setError('');
      setTranscript('');

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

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

        await sendAudioToGnani(audioBlob);
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      setError('Microphone access denied or unavailable.');
      console.error(err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setIsProcessing(true);
    }
  };

 const sendAudioToGnani = async (audioBlob) => {
  try {
    const wavBlob = await convertToWav(audioBlob);

    const formData = new FormData();
    formData.append("audio_file", wavBlob, "recording.wav");

    // STEP 1: Gnani STT
    const sttResponse = await fetch(
      "http://localhost:5000/api/voice/stt",
      {
        method: "POST",
        body: formData,
      }
    );

    const sttResult = await sttResponse.json();

    if (!sttResponse.ok || !sttResult.success) {
      throw new Error(
        sttResult.message || "Gnani speech recognition failed."
      );
    }

    const data = sttResult.data;

    const recognizedText =
      data?.transcript ||
      data?.text ||
      data?.result?.transcript ||
      data?.results?.[0]?.transcript ||
      "";

    if (!recognizedText.trim()) {
      setTranscript(
        "No speech detected. Please speak clearly and try again."
      );
      return;
    }

    setTranscript(recognizedText);

    // STEP 2: Get business ID
    const businessId = localStorage.getItem("businessId");

    if (!businessId) {
      throw new Error(
        "Business ID not found in localStorage."
      );
    }

    // STEP 3: Send transcript to StockSaathi AI Brain
    const brainResponse = await fetch(
      "http://localhost:5000/api/voice-assistant/query",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          businessId,
          transcript: recognizedText,
        }),
      }
    );

    const brainResult = await brainResponse.json();

    if (!brainResponse.ok || !brainResult.success) {
      throw new Error(
        brainResult.message || "StockSaathi AI Brain failed."
      );
    }

    // Display the AI answer
    setTtsText(brainResult.answer);

    // STEP 4: Automatically speak AI answer using Gnani TTS
    await handleSpeak(brainResult.answer);
  } catch (err) {
    setError(err.message || "Unable to process voice query.");
    console.error("Voice assistant error:", err);
  } finally {
    setIsProcessing(false);
  }
};

  const handleSpeak = async (textOverride = "") => {
  const speechText = textOverride || ttsText;

  if (!speechText.trim()) {
    setError("Please enter text to speak.");
    return;
  }

  try {
    setError('');
    setIsSpeaking(true);

    const response = await fetch('http://localhost:5000/api/voice/tts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
     body: JSON.stringify({
  text: speechText,
  language: 'en-IN',
  voice: 'Kaveri',
}),
    });

    const result = await response.json();
    
    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Speech generation failed.');
    }

    const audioBytes = Uint8Array.from(
      atob(result.audio),
      (char) => char.charCodeAt(0)
    );

    const audioBlob = new Blob([audioBytes], {
      type: result.contentType || 'audio/mpeg',
    });

    const audioUrl = URL.createObjectURL(audioBlob);
    const audio = new Audio(audioUrl);

    audio.onended = () => {
      URL.revokeObjectURL(audioUrl);
      setIsSpeaking(false);
    };

    audio.onerror = () => {
      URL.revokeObjectURL(audioUrl);
      setIsSpeaking(false);
      setError('Unable to play generated audio.');
    };

    await audio.play();
  } catch (err) {
    setError(err.message || 'Text-to-speech failed.');
    setIsSpeaking(false);
    console.error('TTS Error:', err);
  }
};

  return (
    <section className="feature-placeholder">
      <div className="feature-placeholder-eyebrow">
        STOCKSAATHI AI · VOICE INTELLIGENCE
      </div>

      <h1>AI Voice Workspace</h1>

      <p>
        Manage your store using Telugu, English or Hindi voice commands.
      </p>

      <div
        style={{
          maxWidth: '700px',
          margin: '32px auto',
          padding: '32px',
          background: '#fffdf8',
          border: '1px solid #eae7df',
          borderRadius: '24px',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            width: '80px',
            height: '80px',
            margin: '0 auto 20px',
            borderRadius: '50%',
            background: isRecording ? '#fce8e5' : '#e8f0e8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {isProcessing ? (
            <Loader2 size={32} color="#426b52" />
          ) : isRecording ? (
            <AudioLines size={32} color="#c77a69" />
          ) : (
            <Mic size={32} color="#426b52" />
          )}
        </div>

        <h2 style={{ color: '#304b38', marginBottom: '8px' }}>
          {isRecording
            ? 'Listening to you...'
            : isProcessing
            ? 'Processing your voice...'
            : 'Talk to StockSaathi'}
        </h2>

        <p style={{ color: '#89897f', marginBottom: '24px' }}>
          {isRecording
            ? 'Speak clearly. Press Stop when you finish.'
            : isProcessing
            ? 'Gnani AI is converting your speech to text.'
            : 'Press the microphone and speak your business command.'}
        </p>

        <button
          onClick={isRecording ? stopRecording : startRecording}
          disabled={isProcessing}
          style={{
            padding: '14px 28px',
            border: 'none',
            borderRadius: '14px',
            background: isRecording ? '#c77a69' : '#426b52',
            color: '#ffffff',
            fontSize: '15px',
            fontWeight: '600',
            cursor: isProcessing ? 'not-allowed' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '10px',
            opacity: isProcessing ? 0.7 : 1,
          }}
        >
          {isRecording ? (
            <>
              <Square size={17} />
              Stop Recording
            </>
          ) : isProcessing ? (
            <>
              <Loader2 size={17} />
              Processing...
            </>
          ) : (
            <>
              <Mic size={17} />
              Start Recording
            </>
          )}
        </button>

        {error && (
          <div
            style={{
              marginTop: '20px',
              color: '#b74736',
              background: '#fce8e5',
              padding: '12px',
              borderRadius: '10px',
            }}
          >
            {error}
          </div>
        )}

        {transcript && (
          <div
            style={{
              marginTop: '28px',
              padding: '20px',
              borderRadius: '14px',
              background: '#f4f3ec',
              textAlign: 'left',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                color: '#426b52',
                fontWeight: '600',
                marginBottom: '12px',
              }}
            >
              <Sparkles size={17} />
              Recognized Speech
            </div>

            <p
              style={{
                color: '#304b38',
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
              }}
            >
              {transcript}
            </p>
          </div>
        )}
      </div>
      <div
  style={{
    marginTop: '28px',
    padding: '20px',
    borderRadius: '14px',
    background: '#f4f3ec',
    textAlign: 'left',
  }}
>
  <h3 style={{ color: '#304b38', marginBottom: '12px' }}>
    AI Voice Response
  </h3>

  <textarea
    value={ttsText}
    onChange={(e) => setTtsText(e.target.value)}
    placeholder="Enter text for StockSaathi to speak..."
    rows={4}
    style={{
      width: '100%',
      padding: '12px',
      borderRadius: '10px',
      border: '1px solid #d8d8cc',
      resize: 'vertical',
      fontSize: '14px',
      boxSizing: 'border-box',
    }}
  />

  <button
    onClick={handleSpeak}
    disabled={isSpeaking}
    style={{
      marginTop: '12px',
      padding: '12px 20px',
      border: 'none',
      borderRadius: '12px',
      background: '#426b52',
      color: '#fff',
      fontWeight: '600',
      cursor: isSpeaking ? 'not-allowed' : 'pointer',
      opacity: isSpeaking ? 0.7 : 1,
    }}
  >
    {isSpeaking ? 'Generating / Playing...' : '🔊 Speak Text'}
  </button>
</div>
    </section>
  );
}

export default AIVoiceWorkspace;