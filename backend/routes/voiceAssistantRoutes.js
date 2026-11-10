const express = require("express");
const router = express.Router();

const {
  processVoiceQuery,
} = require("../controllers/voiceAssistantController");

router.post("/query", processVoiceQuery);

module.exports = router;