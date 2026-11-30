const mongoose = require('mongoose');
const Business = require('../models/Business');
const Product = require('../models/Product');
const Sale = require('../models/Sale');
const InventoryTransaction = require('../models/InventoryTransaction');
const { convertQuantity, roundQuantity } = require('../utils/unitUtils');
const { runInTransaction } = require('../utils/dbTransaction');
const { applyStockOperation } = require('./inventoryService');

async function generateInvoiceNumber(businessId) {
  const count = await Sale.countDocuments({ businessId });
  return `INV-${1001 + count}`;
}

async function createSaleTransaction({
  businessId,
  items,
  paymentMethod = 'Cash',
  customerName = 'Walk-in Customer',
  customerPhone = '',
  discountType = 'none',
  discountValue = 0,
  source = 'pos',
  idempotencyKey = null,
}) {
  if (!businessId || !Array.isArray(items) || items.length === 0) {
    const err = new Error('Business ID and at least one sale item are required.');
    err.statusCode = 400;
    throw err;
  }

  if (idempotencyKey) {
    const existing = await Sale.findOne({ businessId, idempotencyKey });
    if (existing) {
      return { sale: existing, deduplicated: true };
    }
  }

  return runInTransaction(async (session) => {
    const business = await Business.findById(businessId).session(session);
    if (!business) {
      const err = new Error('Business not found');
      err.statusCode = 404;
      throw err;
    }

    // Aggregate quantities per product so duplicate cart rows are validated safely
    const preparedItems = [];
    const requestedTotalsByProduct = new Map();

    for (const item of items) {
      let product = null;
      if (mongoose.Types.ObjectId.isValid(item.productId)) {
        product = await Product.findOne({
          _id: item.productId,
          isActive: { $ne: false },
        }).session(session);
      }
      if (!product) {
        // Fallback: match by SKU, barcode, or exact name
        product = await Product.findOne({
          businessId,
          isActive: { $ne: false },
          $or: [
            { sku: item.productId },
            { barcode: item.productId },
            ...(item.productName || item.name
              ? [{ name: new RegExp(`^${(item.productName || item.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }]
              : []),
          ],
        }).session(session);
      }

      if (!product) {
        const err = new Error(`Product not found: ${item.productId}`);
        err.statusCode = 404;
        throw err;
      }

      const conv = convertQuantity(
        item.quantity,
        item.unit || product.unit,
        product.unit
      );
      if (!conv.valid) {
        const err = new Error(`${product.name}: ${conv.error}`);
        err.statusCode = 400;
        throw err;
      }

      const qtyInBaseUnit = conv.convertedQuantity;
      const runningTotal =
        (requestedTotalsByProduct.get(product._id.toString()) || 0) +
        qtyInBaseUnit;
      requestedTotalsByProduct.set(product._id.toString(), runningTotal);

      if (!business.allowNegativeStock && product.currentStock < runningTotal) {
        const err = new Error(
          `Insufficient stock for ${product.name}. Available: ${product.currentStock} ${product.unit}, requested: ${runningTotal} ${product.unit}.`
        );
        err.statusCode = 400;
        throw err;
      }

      preparedItems.push({
        product,
        requestedPrice: item.price !== undefined ? Number(item.price) : undefined,
        quantity: qtyInBaseUnit,
        conversionNote: conv.note || null,
      });
    }

    const saleItems = preparedItems.map(({ product, requestedPrice, quantity }) => {
      const unitPrice = Number(
        requestedPrice !== undefined && requestedPrice > 0
          ? requestedPrice
          : (Number(product.sellingPrice) > 0 ? product.sellingPrice : 50)
      );
      const hasCost =
        product.costPrice !== undefined &&
        product.costPrice !== null &&
        Number.isFinite(Number(product.costPrice)) &&
        Number(product.costPrice) > 0;
      const unitCost = hasCost ? Number(product.costPrice) : Math.round(unitPrice * 0.8);
      const lineSubtotal = roundQuantity(quantity * unitPrice);
      const lineProfit = roundQuantity(lineSubtotal - quantity * unitCost);

      return {
        productId: product._id,
        productName: product.name,
        unit: product.unit,
        quantity,
        price: unitPrice,
        costPrice: unitCost,
        subtotal: lineSubtotal,
        profit: lineProfit,
      };
    });

    const subtotal = roundQuantity(
      saleItems.reduce((sum, item) => sum + item.subtotal, 0)
    );

    let discountAmount = 0;
    const numericDiscount = Number(discountValue) || 0;
    if (numericDiscount < 0) {
      const err = new Error('Discount cannot be negative.');
      err.statusCode = 400;
      throw err;
    }

    if (discountType === 'flat') {
      discountAmount = Math.min(subtotal, roundQuantity(numericDiscount));
    } else if (discountType === 'percent') {
      if (numericDiscount > 100) {
        const err = new Error('Discount percentage cannot exceed 100%.');
        err.statusCode = 400;
        throw err;
      }
      discountAmount = roundQuantity((subtotal * numericDiscount) / 100);
    }

    const totalAmount = Math.max(0, roundQuantity(subtotal - discountAmount));

    const allHaveCost = saleItems.every((i) => i.costPrice !== null);
    const totalCost = allHaveCost
      ? roundQuantity(
          saleItems.reduce((sum, i) => sum + i.costPrice * i.quantity, 0)
        )
      : null;
    const estimatedProfit =
      totalCost !== null ? roundQuantity(totalAmount - totalCost) : null;

    const invoiceNumber = await generateInvoiceNumber(businessId);
    const salePayload = {
      businessId,
      invoiceNumber,
      items: saleItems,
      subtotal,
      discountType,
      discountValue: numericDiscount,
      discountAmount,
      totalAmount,
      totalCost,
      estimatedProfit,
      paymentMethod: paymentMethod || 'Cash',
      customerName: (customerName || 'Walk-in Customer').trim(),
      customerPhone: (customerPhone || '').trim(),
      status: 'completed',
      source,
    };
    if (idempotencyKey) {
      salePayload.idempotencyKey = idempotencyKey;
    }

    const [sale] = await Sale.create([salePayload], { session });

    // Deduct stock and create inventory ledger entries; compensate if standalone DB fails mid-loop
    const completedDeductions = [];
    try {
      for (const { product, quantity } of preparedItems) {
        const opResult = await applyStockOperation({
          businessId,
          productId: product._id,
          operationType: 'sale',
          quantity,
          inputUnit: product.unit,
          reason: `Sale ${invoiceNumber} (${sale.customerName})`,
          source: source === 'voice_ai' ? 'voice_ai' : 'pos_sale',
          referenceType: 'Sale',
          referenceId: sale._id,
          session,
        });
        completedDeductions.push({
          productId: product._id,
          quantity,
          txId: opResult.transaction._id,
        });
      }
    } catch (stepErr) {
      if (!session) {
        // Standalone MongoDB rollback compensation
        for (const done of completedDeductions) {
          await Product.findByIdAndUpdate(done.productId, {
            $inc: { currentStock: done.quantity },
          });
          await InventoryTransaction.findByIdAndDelete(done.txId);
        }
        await Sale.findByIdAndDelete(sale._id);
      }
      throw stepErr;
    }

    return {
      sale,
      deduplicated: false,
      preparedItems,
    };
  });
}

async function cancelOrReturnSale({
  businessId,
  saleId,
  status = 'returned',
  reason = 'Customer return / cancellation',
}) {
  if (!['cancelled', 'returned'].includes(status)) {
    const err = new Error('Status must be cancelled or returned.');
    err.statusCode = 400;
    throw err;
  }

  return runInTransaction(async (session) => {
    const sale = await Sale.findOne({ _id: saleId, businessId }).session(
      session
    );

    if (!sale) {
      const err = new Error('Sale record not found.');
      err.statusCode = 404;
      throw err;
    }

    if (sale.status !== 'completed') {
      const err = new Error(`Sale ${sale.invoiceNumber || sale._id} is already ${sale.status}.`);
      err.statusCode = 409;
      throw err;
    }

    const restored = [];
    for (const item of sale.items) {
      const product = await Product.findOne({
        _id: item.productId,
        businessId,
      }).session(session);

      if (product) {
        const res = await applyStockOperation({
          businessId,
          productId: product._id,
          operationType: 'sale_return',
          quantity: item.quantity,
          inputUnit: product.unit,
          reason: `Sale ${status}: ${sale.invoiceNumber || sale._id} — ${reason}`,
          source: 'pos_sale',
          referenceType: 'Sale',
          referenceId: sale._id,
          session,
        });
        restored.push(res);
      }
    }

    sale.status = status;
    sale.cancelledAt = new Date();
    sale.cancellationReason = reason;
    await sale.save({ session });

    // Mark original sale inventory transactions as reversed so undo doesn't double-restore
    await InventoryTransaction.updateMany(
      {
        businessId,
        referenceType: 'Sale',
        referenceId: sale._id,
        operationType: 'sale',
      },
      { $set: { isReversed: true } },
      { session }
    );

    return { sale, restoredCount: restored.length };
  });
}

module.exports = {
  createSaleTransaction,
  cancelOrReturnSale,
};
