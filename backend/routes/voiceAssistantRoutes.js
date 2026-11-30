const express = require('express');
const router = express.Router();

const {
  processVoiceQuery,
  confirmVoiceAction,
} = require('../controllers/voiceAssistantController');

router.post('/query', processVoiceQuery);
router.post('/confirm', confirmVoiceAction);

module.exports = router;
