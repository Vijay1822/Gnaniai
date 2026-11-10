const express = require('express');
const multer = require('multer');

const router = express.Router();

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

    if (!process.env.GNANI_API_KEY) {
      return res.status(500).json({
        success: false,
        message: 'Gnani API key is missing in .env',
      });
    }

    const formData = new FormData();

    formData.append(
      'audio_file',
      new Blob([req.file.buffer], {
        type: req.file.mimetype,
      }),
      req.file.originalname
    );

    
formData.append('language_code', 'indic-auto');
formData.append('model', 'prisma-v3.0');
formData.append('format', 'codemix');


    const gnaniResponse = await fetch(
      'https://api.vachana.ai/stt/v3',
      {
        method: 'POST',
        headers: {
          'X-API-Key-ID': process.env.GNANI_API_KEY,
        },
        body: formData,
      }
    );

    const responseData = await gnaniResponse.json();
    console.log('Gnani STT response:', responseData);
    if (!gnaniResponse.ok) {
      return res.status(gnaniResponse.status).json({
        success: false,
        message: 'Gnani STT API failed',
        error: responseData,
      });
    }

    return res.status(200).json({
      success: true,
      data: responseData,
    });
  } catch (error) {
    console.error('Gnani STT Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Speech-to-text processing failed',
    });
  }
});


router.post('/tts', async (req, res) => {
  try {
    const { text, language = 'en-IN' } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Text is required for speech generation',
      });
    }

    if (!process.env.GNANI_API_KEY) {
      return res.status(500).json({
        success: false,
        message: 'Gnani API key is missing in .env',
      });
    }

    const gnaniResponse = await fetch(
      'https://api.vachana.ai/api/v1/tts/sse',
      {
        method: 'POST',
        headers: {
          'X-API-Key-ID': process.env.GNANI_API_KEY,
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
          text,
          voice: 'Shivani',
        }),
      }
    );

    if (!gnaniResponse.ok) {
      const errorText = await gnaniResponse.text();

      return res.status(gnaniResponse.status).json({
        success: false,
        message: 'Gnani TTS API failed',
        error: errorText,
      });
    }

    const sseText = await gnaniResponse.text();
    console.log('GNANI TTS RAW RESPONSE:', sseText.slice(0, 3000));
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
      const jsonData = JSON.parse(
        dataLine.replace(/^data:/, '').trim()
      );

      if (jsonData.audio) {
        audioChunks.push(
          Buffer.from(jsonData.audio, 'base64')
        );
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

  if (error.response) {
    console.error('TTS Status:', error.response.status);
    console.error('TTS Response:', error.response.data);
  }

  res.status(500).json({
    success: false,
    message: error.message || 'Gnani TTS API failed',
    details: error.response?.data || null
  });
}
});


module.exports = router;