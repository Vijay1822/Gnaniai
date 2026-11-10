
const express = require("express");
const router = express.Router();

const {
  chatWithCopilot,
} = require("../controllers/copilotController");

router.post("/chat", chatWithCopilot);

module.exports = router;
