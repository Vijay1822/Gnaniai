const mongoose = require('mongoose');

const inventoryTransactionSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },

    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },

    productName: {
      type: String,
      required: true,
      trim: true,
    },

    operationType: {
      type: String,
      enum: [
        'stock_in',
        'stock_out',
        'sale',
        'sale_return',
        'return',
        'damaged',
        'expired',
        'adjustment',
        'set_stock',
        'transfer',
        'purchase_receive',
        'reversal',
      ],
      required: true,
    },

    quantity: {
      type: Number,
      required: true,
      min: 0,
    },

    quantityChange: {
      type: Number,
      required: true,
    },

    unit: {
      type: String,
      required: true,
    },

    previousStock: {
      type: Number,
      required: true,
    },

    updatedStock: {
      type: Number,
      required: true,
    },

    reason: {
      type: String,
      trim: true,
      default: '',
    },

    source: {
      type: String,
      enum: [
        'voice_ai',
        'manual_ui',
        'pos_sale',
        'purchase_order',
        'system',
        'undo',
        'barcode_scan',
      ],
      default: 'manual_ui',
    },

    referenceType: {
      type: String,
      enum: ['Sale', 'PurchaseOrder', 'InventoryTransaction', 'None'],
      default: 'None',
    },

    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    isReversed: {
      type: Boolean,
      default: false,
    },

    reversedByTransactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InventoryTransaction',
      default: null,
    },

    reversesTransactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InventoryTransaction',
      default: null,
    },

    idempotencyKey: {
      type: String,
      trim: true,
      sparse: true,
    },

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

inventoryTransactionSchema.index({ businessId: 1, createdAt: -1 });
inventoryTransactionSchema.index(
  { businessId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

module.exports = mongoose.model(
  'InventoryTransaction',
  inventoryTransactionSchema
);
