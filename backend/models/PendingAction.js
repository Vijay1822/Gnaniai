const mongoose = require('mongoose');

const pendingActionSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },

    actionType: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      enum: [
        'awaiting_confirmation',
        'needs_clarification',
        'completed',
        'cancelled',
      ],
      default: 'awaiting_confirmation',
    },

    clarificationType: {
      type: String,
      default: '',
    },

    originalTranscript: {
      type: String,
      default: '',
    },

    summary: {
      type: String,
      default: '',
    },

    payload: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },

    candidates: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 15 * 60 * 1000),
      index: { expireAfterSeconds: 0 },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PendingAction', pendingActionSchema);
