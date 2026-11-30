const mongoose = require('mongoose');

const purchaseOrderItemSchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },

  productName: {
    type: String,
    required: true,
  },

  sku: {
    type: String,
    default: '',
  },

  unit: {
    type: String,
    default: 'piece',
  },

  orderedQty: {
    type: Number,
    required: true,
    min: 0.001,
  },

  receivedQty: {
    type: Number,
    default: 0,
    min: 0,
  },

  unitCost: {
    type: Number,
    required: true,
    min: 0,
  },

  lineTotal: {
    type: Number,
    required: true,
    min: 0,
  },
});

const purchaseOrderSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },

    orderNumber: {
      type: String,
      required: true,
      trim: true,
    },

    supplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      required: true,
    },

    supplierName: {
      type: String,
      required: true,
      trim: true,
    },

    status: {
      type: String,
      enum: [
        'Draft',
        'Ordered',
        'Partially Received',
        'Received',
        'Cancelled',
      ],
      default: 'Draft',
    },

    items: [purchaseOrderItemSchema],

    totalAmount: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },

    expectedDeliveryDate: {
      type: Date,
      default: null,
    },

    notes: {
      type: String,
      trim: true,
      default: '',
    },

    orderedAt: {
      type: Date,
      default: null,
    },

    receivedAt: {
      type: Date,
      default: null,
    },

    cancelledAt: {
      type: Date,
      default: null,
    },

    source: {
      type: String,
      enum: ['manual_ui', 'voice_ai', 'reorder_suggestion'],
      default: 'manual_ui',
    },

    idempotencyKey: {
      type: String,
      trim: true,
      sparse: true,
    },
  },
  { timestamps: true }
);

purchaseOrderSchema.index({ businessId: 1, createdAt: -1 });
purchaseOrderSchema.index(
  { businessId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

module.exports = mongoose.model('PurchaseOrder', purchaseOrderSchema);
