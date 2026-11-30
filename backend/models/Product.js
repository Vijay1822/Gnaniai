const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    brand: {
      type: String,
      trim: true,
      default: '',
    },

    sku: {
      type: String,
      required: true,
      trim: true,
    },

    barcode: {
      type: String,
      trim: true,
      default: '',
    },

    category: {
      type: String,
      default: 'General',
      trim: true,
    },

    unit: {
      type: String,
      enum: [
        'kg',
        'g',
        'litre',
        'ml',
        'packet',
        'pouch',
        'bottle',
        'box',
        'piece',
        'bag',
        'carton',
        // Legacy capitalized variants preserved for existing records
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
      default: 'piece',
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
    },

    minimumStock: {
      type: Number,
      default: 5,
      min: 0,
    },

    targetStock: {
      type: Number,
      default: 0,
      min: 0,
    },

    aliases: {
      type: [String],
      default: [],
    },

    image: {
      type: String,
      default: '',
      trim: true,
    },

    supplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null,
    },

    location: {
      type: String,
      trim: true,
      default: 'Main Store',
    },

    expiryDate: {
      type: Date,
      default: null,
    },

    trackExpiry: {
      type: Boolean,
      default: false,
    },

    lastRestockedAt: {
      type: Date,
      default: Date.now,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Prevent duplicate SKUs within the same business
productSchema.index({ businessId: 1, sku: 1 }, { unique: true });

// Fast barcode lookups within the same business
productSchema.index(
  { businessId: 1, barcode: 1 },
  { partialFilterExpression: { barcode: { $type: 'string', $gt: '' } } }
);

module.exports = mongoose.model('Product', productSchema);
