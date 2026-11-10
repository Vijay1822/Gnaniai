
const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    sku: {
      type: String,
      required: true,
      trim: true,
    },

    category: {
      type: String,
      default: 'General',
    },

    unit: {
      type: String,
      enum: [
        'Piece',
        'Box',
        'Carton',
        'Bag',
        'Kg',
        'Gram',
        'Liter',
        'Pack',
        'Bottle',
      ],
      default: 'Piece',
    },

    costPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    sellingPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    currentStock: {
      type: Number,
      default: 0,
      min: 0,
    },

    minimumStock: {
      type: Number,
      default: 5,
      min: 0,
    },

    expiryDate: {
      type: Date,
      default: null,
    },

    trackExpiry: {
      type: Boolean,
      default: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Prevent duplicate SKUs within the same business
productSchema.index(
  { businessId: 1, sku: 1 },
  { unique: true }
);

module.exports = mongoose.model('Product', productSchema);
