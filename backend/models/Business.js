const mongoose = require('mongoose');

const businessSchema = new mongoose.Schema(
  {
    demoKey: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },

    isDemo: {
      type: Boolean,
      default: false,
    },

    businessName: {
      type: String,
      required: true,
      trim: true,
    },

    businessType: {
      type: String,
      trim: true,
      default: 'Kirana Store',
    },

    ownerName: {
      type: String,
      required: true,
      trim: true,
    },

    phone: {
      type: String,
      trim: true,
      default: '',
    },

    email: {
      type: String,
      trim: true,
      default: '',
    },

    address: {
      type: String,
      trim: true,
      default: '',
    },

    gstNumber: {
      type: String,
      trim: true,
      default: '',
    },

    preferredLanguage: {
      type: String,
      enum: ['English', 'Telugu', 'Hindi', 'en', 'te', 'hi'],
      default: 'English',
    },

    currency: {
      type: String,
      default: 'INR',
    },

    confirmationMode: {
      type: String,
      enum: ['always', 'risky_only', 'auto_low_risk', 'always_ask', 'full_auto'],
      default: 'risky_only',
    },

    allowNegativeStock: {
      type: Boolean,
      default: false,
    },

    lowStockAlertEnabled: {
      type: Boolean,
      default: true,
    },

    expiryAlertDays: {
      type: Number,
      default: 30,
      min: 1,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Business', businessSchema);
