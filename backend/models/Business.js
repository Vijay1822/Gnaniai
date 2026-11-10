
const mongoose = require('mongoose');

const businessSchema = new mongoose.Schema(
  {
    businessName: {
      type: String,
      required: true,
      trim: true,
    },

    businessType: {
      type: String,
      enum: [
        'Kirana Store',
        'Supermarket',
        'Wholesale',
        'Warehouse',
        'Retail',
        'Other',
      ],
      default: 'Retail',
    },

    ownerName: {
      type: String,
      required: true,
      trim: true,
    },

    phone: {
      type: String,
      trim: true,
    },

    address: {
      type: String,
      trim: true,
    },

    preferredLanguage: {
      type: String,
      enum: ['English', 'Telugu', 'Hindi'],
      default: 'English',
    },

    currency: {
      type: String,
      default: 'INR',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Business', businessSchema);
