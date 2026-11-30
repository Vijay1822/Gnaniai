const mongoose = require('mongoose');

const saleItemSchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },

  productName: {
    type: String,
    required: true,
  },

  unit: {
    type: String,
    default: 'piece',
  },

  quantity: {
    type: Number,
    required: true,
    min: 0.001,
  },

  price: {
    type: Number,
    required: true,
    min: 0,
  },

  costPrice: {
    type: Number,
    default: null,
  },

  subtotal: {
    type: Number,
    required: true,
  },

  profit: {
    type: Number,
    default: null,
  },
});

const saleSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },

    invoiceNumber: {
      type: String,
      trim: true,
      default: '',
    },

    items: [saleItemSchema],

    subtotal: {
      type: Number,
      default: 0,
    },

    discountType: {
      type: String,
      enum: ['none', 'flat', 'percent'],
      default: 'none',
    },

    discountValue: {
      type: Number,
      default: 0,
      min: 0,
    },

    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    totalCost: {
      type: Number,
      default: null,
    },

    estimatedProfit: {
      type: Number,
      default: null,
    },

    paymentMethod: {
      type: String,
      enum: ['Cash', 'UPI', 'Card', 'Credit'],
      default: 'Cash',
    },

    customerName: {
      type: String,
      default: 'Walk-in Customer',
      trim: true,
    },

    customerPhone: {
      type: String,
      default: '',
      trim: true,
    },

    status: {
      type: String,
      enum: ['completed', 'cancelled', 'returned'],
      default: 'completed',
    },

    source: {
      type: String,
      enum: ['pos', 'voice_ai'],
      default: 'pos',
    },

    cancelledAt: {
      type: Date,
      default: null,
    },

    cancellationReason: {
      type: String,
      default: '',
      trim: true,
    },

    idempotencyKey: {
      type: String,
      trim: true,
      sparse: true,
    },

    saleDate: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

saleSchema.index({ businessId: 1, saleDate: -1 });
saleSchema.index({ businessId: 1, status: 1, saleDate: -1 });
saleSchema.index({ businessId: 1, paymentMethod: 1, saleDate: -1 });
saleSchema.index(
  { businessId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

module.exports = mongoose.model('Sale', saleSchema);
