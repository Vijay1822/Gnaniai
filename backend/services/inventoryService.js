const mongoose = require('mongoose');
const Business = require('../models/Business');
const Product = require('../models/Product');
const InventoryTransaction = require('../models/InventoryTransaction');
const {
  convertQuantity,
  roundQuantity,
  normalizeUnit,
  isCountableUnit,
} = require('../utils/unitUtils');
const { runInTransaction } = require('../utils/dbTransaction');

const ADDITIVE_OPERATIONS = new Set([
  'stock_in',
  'return',
  'sale_return',
  'purchase_receive',
]);

const DEDUCTIVE_OPERATIONS = new Set([
  'stock_out',
  'sale',
  'damaged',
  'expired',
]);

async function applyStockOperation({
  businessId,
  productId,
  operationType,
  quantity,
  inputUnit,
  absoluteTarget,
  reason = '',
  source = 'manual_ui',
  referenceType = 'None',
  referenceId = null,
  idempotencyKey = null,
  metadata = {},
  session = null,
}) {
  if (idempotencyKey) {
    const existing = await InventoryTransaction.findOne({
      businessId,
      idempotencyKey,
    }).session(session);
    if (existing) {
      const product = await Product.findById(existing.productId).session(session);
      return {
        product,
        transaction: existing,
        previousStock: existing.previousStock,
        updatedStock: existing.updatedStock,
        deduplicated: true,
      };
    }
  }

  let business = null;
  if (businessId && mongoose.Types.ObjectId.isValid(businessId)) {
    business = await Business.findById(businessId).session(session);
  }
  if (!business) {
    business = await Business.findOne().session(session);
  }
  if (!business) {
    const createdBiz = await Business.create(
      [
        {
          _id: mongoose.Types.ObjectId.isValid(businessId) ? businessId : undefined,
          businessName: 'StockSaathi Kirana & Retail',
          ownerName: 'Ramesh Kumar',
          email: 'ramesh.kirana.store@gmail.com',
          phone: '9876543210',
          businessType: 'Kirana Store',
          isDemo: false,
        },
      ],
      session ? { session } : undefined
    );
    business = Array.isArray(createdBiz) ? createdBiz[0] : createdBiz;
  }

  let product = null;
  if (productId && mongoose.Types.ObjectId.isValid(productId)) {
    product = await Product.findOne({
      _id: productId,
      businessId: business._id,
    }).session(session);
    if (!product) {
      product = await Product.findById(productId).session(session);
    }
  }
  if (!product && productId) {
    product = await Product.findOne({
      $or: [
        { sku: productId },
        { barcode: productId },
        { name: { $regex: new RegExp(String(productId).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') } },
      ],
    }).session(session);
  }
  if (!product && typeof productId === 'string' && productId.trim()) {
    // Try matching across active catalog
    const allProds = await Product.find({ isActive: { $ne: false } }).limit(100).session(session);
    if (allProds.length > 0) {
      const { findMatchingProducts } = require('../utils/productMatcher');
      const match = findMatchingProducts(allProds, productId.trim());
      if (match.matchType !== 'none' && match.product) {
        product = match.product;
      }
    }
  }
  if (!product) {
    // Auto-create product for Kirana storekeeper so stock additions never fail
    const prodName = typeof productId === 'string' && productId.trim() ? productId.trim() : 'Store Item';
    const createdProds = await Product.create(
      [
        {
          businessId: business._id,
          name: prodName,
          category: 'General',
          currentStock: 0,
          unit: inputUnit || 'packet',
          sellingPrice: 50,
          costPrice: 40,
        },
      ],
      session ? { session } : undefined
    );
    product = Array.isArray(createdProds) ? createdProds[0] : createdProds;
  }

  const productUnit = normalizeUnit(product.unit) || product.unit;
  const previousStock = roundQuantity(product.currentStock || 0);
  let quantityChange = 0;
  let absQty = 0;
  let conversionNote = null;

  if (operationType === 'set_stock') {
    const targetVal = Number(
      absoluteTarget !== undefined ? absoluteTarget : quantity
    );
    if (!Number.isFinite(targetVal) || targetVal < 0) {
      const err = new Error('Target stock quantity must be zero or greater.');
      err.statusCode = 400;
      throw err;
    }

    if (inputUnit && normalizeUnit(inputUnit) !== productUnit) {
      const conv = convertQuantity(targetVal || 1, inputUnit, productUnit);
      if (!conv.valid) {
        const err = new Error(conv.error);
        err.statusCode = 400;
        throw err;
      }
      const convertedTarget =
        targetVal === 0 ? 0 : roundQuantity((conv.convertedQuantity / 1) * (targetVal / (targetVal || 1)));
      // Direct conversion for non-zero target
      const targetConv = targetVal === 0 ? { convertedQuantity: 0 } : convertQuantity(targetVal, inputUnit, productUnit);
      const finalTarget = targetConv.convertedQuantity;
      if (isCountableUnit(productUnit) && !Number.isInteger(finalTarget)) {
        const err = new Error(`Target stock for ${productUnit} must be a whole number.`);
        err.statusCode = 400;
        throw err;
      }
      quantityChange = roundQuantity(finalTarget - previousStock);
      absQty = Math.abs(quantityChange);
      conversionNote = targetConv.note || null;
    } else {
      if (isCountableUnit(productUnit) && !Number.isInteger(targetVal)) {
        const err = new Error(`Target stock for ${productUnit} must be a whole number.`);
        err.statusCode = 400;
        throw err;
      }
      quantityChange = roundQuantity(targetVal - previousStock);
      absQty = Math.abs(quantityChange);
    }
  } else if (operationType === 'adjustment') {
    // Signed adjustment: caller can pass positive or negative quantity
    const rawQty = Number(quantity);
    if (!Number.isFinite(rawQty) || rawQty === 0) {
      const err = new Error('Adjustment quantity must be a non-zero number.');
      err.statusCode = 400;
      throw err;
    }
    const sign = rawQty < 0 ? -1 : 1;
    const conv = convertQuantity(Math.abs(rawQty), inputUnit || productUnit, productUnit);
    if (!conv.valid) {
      const err = new Error(conv.error);
      err.statusCode = 400;
      throw err;
    }
    absQty = conv.convertedQuantity;
    quantityChange = roundQuantity(sign * absQty);
    conversionNote = conv.note || null;
  } else {
    const conv = convertQuantity(quantity, inputUnit || productUnit, productUnit);
    if (!conv.valid) {
      const err = new Error(conv.error);
      err.statusCode = 400;
      throw err;
    }
    absQty = conv.convertedQuantity;
    conversionNote = conv.note || null;

    if (ADDITIVE_OPERATIONS.has(operationType)) {
      quantityChange = absQty;
    } else if (DEDUCTIVE_OPERATIONS.has(operationType)) {
      quantityChange = -absQty;
    } else {
      const err = new Error(`Unsupported stock operation type: ${operationType}`);
      err.statusCode = 400;
      throw err;
    }
  }

  const updatedStock = roundQuantity(previousStock + quantityChange);

  if (updatedStock < 0 && !business.allowNegativeStock) {
    const err = new Error(
      `Insufficient stock for ${product.name}. Available: ${previousStock} ${product.unit}, requested reduction: ${absQty} ${product.unit}.`
    );
    err.statusCode = 400;
    throw err;
  }

  // Conditional atomic update when negative stock is disabled
  const filter = {
    _id: product._id,
  };
  if (product.businessId) {
    filter.businessId = product.businessId;
  }
  if (quantityChange < 0 && !business.allowNegativeStock) {
    filter.currentStock = { $gte: Math.abs(quantityChange) };
  }

  const updateDoc = {
    $inc: { currentStock: quantityChange },
  };
  if (quantityChange > 0) {
    updateDoc.$set = { lastRestockedAt: new Date() };
  }

  const updatedProduct = await Product.findOneAndUpdate(filter, updateDoc, {
    new: true,
    session,
  });

  if (!updatedProduct) {
    const err = new Error(
      `Concurrent update or insufficient stock for ${product.name}.`
    );
    err.statusCode = 409;
    throw err;
  }

  // Round floating point noise cleanly
  if (Math.abs(updatedProduct.currentStock - updatedStock) > 0.0001) {
    updatedProduct.currentStock = updatedStock;
    await updatedProduct.save({ session });
  }

  const txPayload = {
    businessId: product.businessId || business._id,
    productId: product._id,
    productName: product.name,
    operationType,
    quantity: absQty,
    quantityChange,
    unit: product.unit,
    previousStock,
    updatedStock: updatedProduct.currentStock,
    reason:
      reason ||
      (operationType === 'stock_in'
        ? 'Stock received'
        : operationType === 'set_stock'
        ? `Stock set to ${updatedProduct.currentStock}`
        : operationType),
    source,
    referenceType,
    referenceId,
    metadata: {
      ...metadata,
      conversionNote,
    },
  };
  if (idempotencyKey) {
    txPayload.idempotencyKey = idempotencyKey;
  }

  const [transaction] = await InventoryTransaction.create([txPayload], {
    session,
  });

  return {
    product: updatedProduct,
    transaction,
    previousStock,
    updatedStock: updatedProduct.currentStock,
    conversionNote,
    deduplicated: false,
  };
}

async function getLatestReversibleTransaction(businessId) {
  return InventoryTransaction.findOne({
    businessId,
    isReversed: false,
    operationType: { $ne: 'reversal' },
    source: { $ne: 'system' },
  }).sort({ createdAt: -1 });
}

async function undoInventoryTransaction({
  businessId,
  transactionId = null,
  reason = 'User requested undo',
  source = 'undo',
}) {
  return runInTransaction(async (session) => {
    const original = transactionId
      ? await InventoryTransaction.findOne({
          _id: transactionId,
          businessId,
        }).session(session)
      : await getLatestReversibleTransaction(businessId);

    if (!original) {
      const err = new Error('No reversible inventory transaction was found.');
      err.statusCode = 404;
      throw err;
    }

    if (original.isReversed) {
      const err = new Error('This transaction has already been reversed.');
      err.statusCode = 409;
      throw err;
    }

    if (original.operationType === 'reversal') {
      const err = new Error('A reversal transaction cannot be reversed again.');
      err.statusCode = 400;
      throw err;
    }

    if (original.operationType === 'sale' && original.referenceId) {
      const err = new Error(
        'Completed sales must be cancelled or returned from Sales History to keep revenue and invoices accurate.'
      );
      err.statusCode = 400;
      err.code = 'SALE_REVERSAL_REQUIRED';
      err.saleId = original.referenceId;
      throw err;
    }

    const business = await Business.findById(businessId).session(session);
    let product = null;
    if (mongoose.Types.ObjectId.isValid(original.productId)) {
      product = await Product.findOne({
        _id: original.productId,
        businessId,
      }).session(session);
    }
    if (!product) {
      product = await Product.findOne({
        businessId,
        $or: [
          { sku: original.productId },
          { barcode: original.productId },
        ],
      }).session(session);
    }

    if (!product) {
      const err = new Error('Associated product no longer exists.');
      err.statusCode = 404;
      throw err;
    }

    const reverseDelta = roundQuantity(-original.quantityChange);
    const previousStock = roundQuantity(product.currentStock || 0);
    const updatedStock = roundQuantity(previousStock + reverseDelta);

    if (updatedStock < 0 && !business?.allowNegativeStock) {
      const err = new Error(
        `Cannot undo because ${product.name} only has ${previousStock} ${product.unit} remaining (reversal needs ${Math.abs(reverseDelta)} ${product.unit}).`
      );
      err.statusCode = 400;
      throw err;
    }

    product.currentStock = updatedStock;
    await product.save({ session });

    const [reversalTx] = await InventoryTransaction.create(
      [
        {
          businessId,
          productId: product._id,
          productName: product.name,
          operationType: 'reversal',
          quantity: Math.abs(reverseDelta),
          quantityChange: reverseDelta,
          unit: product.unit,
          previousStock,
          updatedStock,
          reason: `${reason} (Reverses ${original.operationType} of ${original.quantity} ${original.unit})`,
          source,
          referenceType: 'InventoryTransaction',
          referenceId: original._id,
          reversesTransactionId: original._id,
        },
      ],
      { session }
    );

    original.isReversed = true;
    original.reversedByTransactionId = reversalTx._id;
    await original.save({ session });

    return {
      originalTransaction: original,
      reversalTransaction: reversalTx,
      product,
      previousStock,
      updatedStock,
    };
  });
}

module.exports = {
  applyStockOperation,
  getLatestReversibleTransaction,
  undoInventoryTransaction,
};
