const mongoose = require('mongoose');
const Supplier = require('../models/Supplier');
const Product = require('../models/Product');
const Sale = require('../models/Sale');
const PurchaseOrder = require('../models/PurchaseOrder');
const { convertQuantity, roundQuantity } = require('../utils/unitUtils');
const { runInTransaction } = require('../utils/dbTransaction');
const { applyStockOperation } = require('./inventoryService');

async function generateOrderNumber(businessId) {
  const count = await PurchaseOrder.countDocuments({ businessId });
  return `PO-${1001 + count}`;
}

async function createPurchaseOrder({
  businessId,
  supplierId,
  items,
  expectedDeliveryDate = null,
  notes = '',
  status = 'Ordered',
  source = 'manual_ui',
  idempotencyKey = null,
}) {
  if (!businessId || !Array.isArray(items) || items.length === 0) {
    const err = new Error('Business ID and at least one item are required.');
    err.statusCode = 400;
    throw err;
  }

  if (!['Draft', 'Ordered'].includes(status)) {
    const err = new Error('New purchase orders can only start as Draft or Ordered.');
    err.statusCode = 400;
    throw err;
  }

  if (idempotencyKey) {
    const existing = await PurchaseOrder.findOne({ businessId, idempotencyKey });
    if (existing) return { purchaseOrder: existing, deduplicated: true };
  }

  let supplier = null;
  if (supplierId) {
    supplier = await Supplier.findOne({ _id: supplierId, businessId });
  }
  if (!supplier) {
    supplier = await Supplier.findOne({ businessId, isActive: true });
  }
  if (!supplier) {
    supplier = await Supplier.create({
      businessId,
      name: 'General Wholesale Supplier',
      contactPerson: 'Primary Vendor',
    });
  }

  const poItems = [];
  for (const rawItem of items) {
    const product = await Product.findOne({
      _id: rawItem.productId,
      businessId,
    });
    if (!product) {
      const err = new Error(`Product not found: ${rawItem.productId}`);
      err.statusCode = 404;
      throw err;
    }

    const conv = convertQuantity(
      rawItem.orderedQty || rawItem.quantity,
      rawItem.unit || product.unit,
      product.unit
    );
    if (!conv.valid) {
      const err = new Error(`${product.name}: ${conv.error}`);
      err.statusCode = 400;
      throw err;
    }

    const unitCost =
      rawItem.unitCost !== undefined && rawItem.unitCost !== null
        ? Number(rawItem.unitCost)
        : Number(product.costPrice || 0);

    if (!Number.isFinite(unitCost) || unitCost < 0) {
      const err = new Error(`Invalid unit cost for ${product.name}`);
      err.statusCode = 400;
      throw err;
    }

    const lineTotal = roundQuantity(conv.convertedQuantity * unitCost);
    poItems.push({
      productId: product._id,
      productName: product.name,
      sku: product.sku,
      unit: product.unit,
      orderedQty: conv.convertedQuantity,
      receivedQty: 0,
      unitCost,
      lineTotal,
    });
  }

  const totalAmount = roundQuantity(
    poItems.reduce((sum, item) => sum + item.lineTotal, 0)
  );
  const orderNumber = await generateOrderNumber(businessId);

  const poPayload = {
    businessId,
    orderNumber,
    supplierId: supplier._id,
    supplierName: supplier.name,
    status,
    items: poItems,
    totalAmount,
    expectedDeliveryDate: expectedDeliveryDate ? new Date(expectedDeliveryDate) : null,
    notes: notes || '',
    orderedAt: status === 'Ordered' ? new Date() : null,
    source,
  };
  if (idempotencyKey) {
    poPayload.idempotencyKey = idempotencyKey;
  }

  const purchaseOrder = await PurchaseOrder.create(poPayload);
  return { purchaseOrder, deduplicated: false };
}

async function receivePurchaseOrderItems({
  businessId,
  purchaseOrderId,
  receivedItems = null,
  notes = '',
}) {
  return runInTransaction(async (session) => {
    const po = await PurchaseOrder.findOne({
      _id: purchaseOrderId,
      businessId,
    }).session(session);

    if (!po) {
      const err = new Error('Purchase order not found.');
      err.statusCode = 404;
      throw err;
    }

    if (po.status === 'Cancelled') {
      const err = new Error('Cannot receive a cancelled purchase order.');
      err.statusCode = 400;
      throw err;
    }

    if (po.status === 'Received') {
      const err = new Error('This purchase order has already been fully received.');
      err.statusCode = 409;
      throw err;
    }

    const receiptMap = new Map();
    if (Array.isArray(receivedItems) && receivedItems.length > 0) {
      for (const r of receivedItems) {
        const qty = Number(r.quantity);
        if (Number.isFinite(qty) && qty > 0) {
          receiptMap.set(String(r.productId), qty);
        }
      }
    } else {
      // Receive all remaining quantities across all items
      for (const item of po.items) {
        const remaining = roundQuantity(item.orderedQty - (item.receivedQty || 0));
        if (remaining > 0) {
          receiptMap.set(String(item.productId), remaining);
        }
      }
    }

    if (receiptMap.size === 0) {
      const err = new Error('No positive receive quantities were provided.');
      err.statusCode = 400;
      throw err;
    }

    const updatedProducts = [];
    for (const item of po.items) {
      const incoming = receiptMap.get(String(item.productId));
      if (!incoming) continue;

      const remaining = roundQuantity(item.orderedQty - (item.receivedQty || 0));
      if (incoming > remaining + 0.0001) {
        const err = new Error(
          `Cannot receive ${incoming} ${item.unit} of ${item.productName}; only ${remaining} ${item.unit} remaining on ${po.orderNumber}.`
        );
        err.statusCode = 400;
        throw err;
      }

      const opResult = await applyStockOperation({
        businessId,
        productId: item.productId,
        operationType: 'purchase_receive',
        quantity: incoming,
        inputUnit: item.unit,
        reason: `Received against ${po.orderNumber} from ${po.supplierName}${notes ? ` (${notes})` : ''}`,
        source: 'purchase_order',
        referenceType: 'PurchaseOrder',
        referenceId: po._id,
        session,
      });

      item.receivedQty = roundQuantity((item.receivedQty || 0) + incoming);
      updatedProducts.push(opResult);
    }

    const allFullyReceived = po.items.every(
      (item) => (item.receivedQty || 0) >= item.orderedQty - 0.0001
    );

    po.status = allFullyReceived ? 'Received' : 'Partially Received';
    if (allFullyReceived) {
      po.receivedAt = new Date();
    }
    if (!po.orderedAt) {
      po.orderedAt = new Date();
    }

    await po.save({ session });

    return {
      purchaseOrder: po,
      updatedProducts,
    };
  });
}

async function cancelPurchaseOrder({ businessId, purchaseOrderId, reason = '' }) {
  const po = await PurchaseOrder.findOne({ _id: purchaseOrderId, businessId });
  if (!po) {
    const err = new Error('Purchase order not found.');
    err.statusCode = 404;
    throw err;
  }

  if (po.status === 'Received') {
    const err = new Error('Cannot cancel a purchase order that has already been fully received.');
    err.statusCode = 400;
    throw err;
  }

  if (po.status === 'Cancelled') {
    const err = new Error('Purchase order is already cancelled.');
    err.statusCode = 409;
    throw err;
  }

  po.status = 'Cancelled';
  po.cancelledAt = new Date();
  if (reason) {
    po.notes = po.notes ? `${po.notes} | Cancelled: ${reason}` : `Cancelled: ${reason}`;
  }
  await po.save();

  return po;
}

async function getProcurementIntelligence(businessId) {
  const [products, suppliers, sales, activePOs] = await Promise.all([
    Product.find({ businessId, isActive: { $ne: false } }).populate('supplierId', 'name phone'),
    Supplier.find({ businessId, isActive: true }),
    Sale.find({
      businessId,
      status: 'completed',
      saleDate: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
    }),
    PurchaseOrder.find({
      businessId,
      status: { $in: ['Draft', 'Ordered', 'Partially Received'] },
    }),
  ]);

  const salesQtyByProduct = new Map();
  for (const sale of sales) {
    for (const item of sale.items) {
      const pid = String(item.productId);
      salesQtyByProduct.set(pid, (salesQtyByProduct.get(pid) || 0) + item.quantity);
    }
  }

  const incomingByProduct = new Map();
  for (const po of activePOs) {
    for (const item of po.items) {
      const remaining = Math.max(0, item.orderedQty - (item.receivedQty || 0));
      const pid = String(item.productId);
      incomingByProduct.set(pid, (incomingByProduct.get(pid) || 0) + remaining);
    }
  }

  const avgSoldPerProduct =
    products.length > 0
      ? Array.from(salesQtyByProduct.values()).reduce((a, b) => a + b, 0) / products.length
      : 0;

  const recommendations = [];
  const outOfStockProducts = [];
  const highDemandProducts = [];

  for (const product of products) {
    const pid = String(product._id);
    const sold30d = roundQuantity(salesQtyByProduct.get(pid) || 0);
    const incomingQty = roundQuantity(incomingByProduct.get(pid) || 0);
    const target =
      product.targetStock > 0
        ? product.targetStock
        : Math.max((product.minimumStock || 5) * 2, Math.ceil(sold30d));
    const effectiveStock = roundQuantity(product.currentStock + incomingQty);

    if (product.currentStock <= 0) {
      outOfStockProducts.push(product);
    }

    if (sold30d > Math.max(5, avgSoldPerProduct * 1.4)) {
      highDemandProducts.push({
        _id: product._id,
        name: product.name,
        unit: product.unit,
        currentStock: product.currentStock,
        sold30d,
      });
    }

    if (product.currentStock <= product.minimumStock) {
      const suggestedQty = Math.max(
        1,
        Math.ceil(target - effectiveStock)
      );
      if (suggestedQty > 0) {
        const preferredSupplier =
          product.supplierId || suppliers[0] || null;
        recommendations.push({
          productId: product._id,
          productName: product.name,
          sku: product.sku,
          unit: product.unit,
          currentStock: product.currentStock,
          minimumStock: product.minimumStock,
          targetStock: target,
          incomingOrderedQty: incomingQty,
          soldLast30Days: sold30d,
          suggestedReorderQty: suggestedQty,
          unitCost: product.costPrice || 0,
          estimatedCost: roundQuantity(suggestedQty * (product.costPrice || 0)),
          preferredSupplier: preferredSupplier
            ? {
                _id: preferredSupplier._id,
                name: preferredSupplier.name,
                phone: preferredSupplier.phone,
              }
            : null,
          urgency: product.currentStock <= 0 ? 'critical' : 'low',
        });
      }
    }
  }

  recommendations.sort((a, b) => {
    if (a.urgency !== b.urgency) return a.urgency === 'critical' ? -1 : 1;
    return a.currentStock - b.currentStock;
  });

  const totalEstimatedReorderCost = roundQuantity(
    recommendations.reduce((sum, r) => sum + r.estimatedCost, 0)
  );

  return {
    recommendations,
    totalEstimatedReorderCost,
    outOfStockCount: outOfStockProducts.length,
    outOfStockProducts,
    highDemandProducts,
  };
}

module.exports = {
  createPurchaseOrder,
  receivePurchaseOrderItems,
  cancelPurchaseOrder,
  getProcurementIntelligence,
};
