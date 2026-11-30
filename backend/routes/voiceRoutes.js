const express = require('express');
const multer = require('multer');
const Groq = require('groq-sdk');

const router = express.Router();

const rawGnaniKey = (process.env.GNANI_API_KEY || '').trim();
const isGnaniConfigured = Boolean(
  rawGnaniKey &&
  !rawGnaniKey.includes('your_') &&
  !rawGnaniKey.includes('replace_') &&
  rawGnaniKey.length > 5
);

const rawGroqKey = (process.env.GROQ_API_KEY || '').trim();
const isGroqConfigured = Boolean(
  rawGroqKey &&
  !rawGroqKey.includes('your_') &&
  !rawGroqKey.includes('replace_') &&
  rawGroqKey.length > 10
);

const groq = isGroqConfigured
  ? new Groq({ apiKey: rawGroqKey })
  : null;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
  },
});

router.post('/stt', upload.single('audio_file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No audio file uploaded',
      });
    }

    // Gracefully report when no speech provider API key is present
    if (!isGnaniConfigured && !isGroqConfigured) {
      return res.status(503).json({
        success: false,
        configured: false,
        provider: 'voice_ai',
        message:
          'Speech recognition credentials are not configured on the backend. Please configure GNANI_API_KEY or GROQ_API_KEY to activate voice transcription. You can type commands directly.',
      });
    }

    let recognizedText = '';

    // 1. Try Gnani STT first if configured
    if (isGnaniConfigured) {
      try {
        const formData = new FormData();
        formData.append(
          'audio_file',
          new Blob([req.file.buffer], {
            type: req.file.mimetype || 'audio/wav',
          }),
          req.file.originalname || 'recording.wav'
        );
        formData.append('language_code', 'indic-auto');
        formData.append('model', 'prisma-v3.0');
        formData.append('format', 'codemix');

        const gnaniResponse = await fetch('https://api.vachana.ai/stt/v3', {
          method: 'POST',
          headers: {
            'X-API-Key-ID': rawGnaniKey,
          },
          body: formData,
        });

        if (gnaniResponse.ok) {
          const responseData = await gnaniResponse.json();
          recognizedText =
            responseData?.transcript ||
            responseData?.text ||
            responseData?.result?.transcript ||
            responseData?.results?.[0]?.transcript ||
            '';
          if (recognizedText.trim()) {
            return res.status(200).json({
              success: true,
              data: { transcript: recognizedText.trim(), source: 'gnani' },
            });
          }
        }
      } catch (gnaniErr) {
        console.warn('Gnani STT notice, falling back to Whisper:', gnaniErr.message);
      }
    }

    // 2. Ultra-reliable Groq Whisper fallback (sub-second, high-accuracy across Indian languages)
    if (groq) {
      try {
        const filename = req.file.originalname || (req.file.mimetype?.includes('webm') ? 'recording.webm' : 'recording.wav');
        const fileObj = await Groq.toFile(
          req.file.buffer,
          filename,
          { type: req.file.mimetype || 'audio/webm' }
        );
        const whisperRes = await groq.audio.transcriptions.create({
          file: fileObj,
          model: 'whisper-large-v3-turbo',
        });
        const text = whisperRes?.text?.trim() || '';
        if (text) {
          return res.status(200).json({
            success: true,
            data: { transcript: text, source: 'whisper' },
          });
        }
      } catch (whisperErr) {
        console.error('Groq Whisper STT Error:', whisperErr.message);
      }
    }

    return res.status(200).json({
      success: true,
      data: { transcript: recognizedText || '' },
    });
  } catch (error) {
    console.error('STT Processing Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Speech-to-text processing failed',
    });
  }
});

router.post('/tts', async (req, res) => {
  try {
    const { text, voice = 'Shivani' } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Text is required for speech generation',
      });
    }

    if (!isGnaniConfigured) {
      return res.status(503).json({
        success: false,
        configured: false,
        provider: 'gnani',
        message: 'Gnani TTS API key is not configured on backend. Set GNANI_API_KEY in backend/.env to enable neural voice playback.',
      });
    }

    const gnaniResponse = await fetch('https://api.vachana.ai/api/v1/tts/sse', {
      method: 'POST',
      headers: {
        'X-API-Key-ID': rawGnaniKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        audio_config: {
          bitrate: '192k',
          container: 'mp3',
          encoding: 'linear_pcm',
          num_channels: 1,
          sample_rate: 44100,
          sample_width: 2,
        },
        model: 'timbre-v3.0',
        text: text.slice(0, 1200),
        voice: voice || 'Shivani',
      }),
    });

    if (!gnaniResponse.ok) {
      const errorText = await gnaniResponse.text();
      return res.status(gnaniResponse.status).json({
        success: false,
        message:
          gnaniResponse.status === 429
            ? 'Voice synthesis is busy; please try again in a moment.'
            : 'Gnani TTS API failed',
        error: errorText,
      });
    }

    const sseText = await gnaniResponse.text();
    const audioChunks = [];
    const events = sseText.split(/\r?\n\r?\n/);

    for (const event of events) {
      const lines = event.split(/\r?\n/);
      const eventName = lines
        .find((line) => line.startsWith('event:'))
        ?.replace('event:', '')
        .trim();
      const dataLine = lines.find((line) => line.startsWith('data:'));

      if (eventName === 'chunk' && dataLine) {
        try {
          const jsonData = JSON.parse(dataLine.replace(/^data:/, '').trim());
          if (jsonData.audio) {
            audioChunks.push(Buffer.from(jsonData.audio, 'base64'));
          }
        } catch (error) {
          console.error('Error parsing Gnani audio chunk:', error.message);
        }
      }
    }

    if (audioChunks.length === 0) {
      return res.status(502).json({
        success: false,
        message: 'Gnani returned no audio chunks',
      });
    }

    const audioBuffer = Buffer.concat(audioChunks);
    return res.status(200).json({
      success: true,
      audio: audioBuffer.toString('base64'),
      contentType: 'audio/mpeg',
    });
  } catch (error) {
    console.error('Gnani TTS Error:', error.message);
    return res.status(500).json({
      success: false,
      message: error.message || 'Gnani TTS API failed',
    });
  }
});

module.exports = router;
