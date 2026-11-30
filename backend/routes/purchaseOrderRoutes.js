const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const PurchaseOrder = require('../models/PurchaseOrder');
const {
  createPurchaseOrder,
  receivePurchaseOrderItems,
  cancelPurchaseOrder,
  getProcurementIntelligence,
} = require('../services/procurementService');

// PROCUREMENT INTELLIGENCE & REORDER SUGGESTIONS
router.get('/intelligence', async (req, res) => {
  try {
    const { businessId } = req.query;
    if (!businessId || !mongoose.Types.ObjectId.isValid(businessId)) {
      return res.status(400).json({ success: false, message: 'Valid Business ID is required' });
    }

    const data = await getProcurementIntelligence(businessId);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// LIST PURCHASE ORDERS
router.get('/', async (req, res) => {
  try {
    const { businessId, status } = req.query;
    if (!businessId || !mongoose.Types.ObjectId.isValid(businessId)) {
      return res.status(400).json({ success: false, message: 'Valid Business ID is required' });
    }

    const filter = { businessId };
    if (status && status !== 'All') {
      filter.status = status;
    }

    const orders = await PurchaseOrder.find(filter)
      .populate('supplierId', 'name phone')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: orders.length,
      data: orders,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// CREATE PURCHASE ORDER (Draft or Ordered — never adds stock directly)
router.post('/', async (req, res) => {
  try {
    const result = await createPurchaseOrder({
      ...req.body,
      source: req.body.source || 'manual_ui',
    });

    return res.status(201).json({
      success: true,
      message: `Purchase order ${result.purchaseOrder.orderNumber} created (${result.purchaseOrder.status}).`,
      data: result.purchaseOrder,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
});

// CONFIRM DRAFT PURCHASE ORDER -> ORDERED
router.patch('/:id/confirm', async (req, res) => {
  try {
    const po = await PurchaseOrder.findById(req.params.id);
    if (!po) {
      return res.status(404).json({ success: false, message: 'Purchase order not found' });
    }
    if (po.status !== 'Draft') {
      return res.status(400).json({
        success: false,
        message: `Only Draft orders can be confirmed (current status: ${po.status}).`,
      });
    }

    po.status = 'Ordered';
    po.orderedAt = new Date();
    await po.save();

    return res.status(200).json({
      success: true,
      message: `${po.orderNumber} confirmed and marked as Ordered.`,
      data: po,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// RECEIVE FULL OR PARTIAL PURCHASE ORDER ITEMS (updates inventory via ledger)
router.post('/:id/receive', async (req, res) => {
  try {
    const { businessId, items, notes } = req.body;
    if (!businessId) {
      return res.status(400).json({ success: false, message: 'Business ID is required' });
    }

    const result = await receivePurchaseOrderItems({
      businessId,
      purchaseOrderId: req.params.id,
      receivedItems: items,
      notes,
    });

    return res.status(200).json({
      success: true,
      message: `${result.purchaseOrder.orderNumber} updated to ${result.purchaseOrder.status}. Stock added to inventory.`,
      data: result.purchaseOrder,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
});

// CANCEL PURCHASE ORDER
router.post('/:id/cancel', async (req, res) => {
  try {
    const { businessId, reason } = req.body;
    if (!businessId) {
      return res.status(400).json({ success: false, message: 'Business ID is required' });
    }

    const po = await cancelPurchaseOrder({
      businessId,
      purchaseOrderId: req.params.id,
      reason,
    });

    return res.status(200).json({
      success: true,
      message: `${po.orderNumber} cancelled.`,
      data: po,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
});

module.exports = router;
