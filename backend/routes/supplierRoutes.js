const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const Supplier = require('../models/Supplier');
const Product = require('../models/Product');
const PurchaseOrder = require('../models/PurchaseOrder');

// GET ALL SUPPLIERS
router.get('/', async (req, res) => {
  try {
    const { businessId, search } = req.query;
    if (!businessId || !mongoose.Types.ObjectId.isValid(businessId)) {
      return res.status(400).json({ success: false, message: 'Valid Business ID is required' });
    }

    const filter = { businessId, isActive: { $ne: false } };
    if (search && search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { name: regex },
        { contactPerson: regex },
        { phone: regex },
      ];
    }

    const suppliers = await Supplier.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: suppliers.length,
      data: suppliers,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// CREATE SUPPLIER
router.post('/', async (req, res) => {
  try {
    const {
      businessId,
      name,
      contactPerson,
      phone,
      email,
      address,
      gstNumber,
      categories,
      notes,
    } = req.body;

    if (!businessId || !name) {
      return res.status(400).json({
        success: false,
        message: 'Business ID and supplier name are required',
      });
    }

    const supplier = await Supplier.create({
      businessId,
      name: name.trim(),
      contactPerson: (contactPerson || '').trim(),
      phone: (phone || '').trim(),
      email: (email || '').trim(),
      address: (address || '').trim(),
      gstNumber: (gstNumber || '').trim(),
      categories: Array.isArray(categories) ? categories : [],
      notes: (notes || '').trim(),
    });

    return res.status(201).json({
      success: true,
      message: 'Supplier added successfully',
      data: supplier,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// UPDATE SUPPLIER
router.put('/:id', async (req, res) => {
  try {
    const supplier = await Supplier.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    if (!supplier) {
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Supplier updated successfully',
      data: supplier,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// ARCHIVE SUPPLIER
router.delete('/:id', async (req, res) => {
  try {
    const supplier = await Supplier.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    if (!supplier) {
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }
    return res.status(200).json({
      success: true,
      message: 'Supplier archived successfully',
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// SUPPLIER DETAILS & PURCHASE HISTORY
router.get('/:id/history', async (req, res) => {
  try {
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) {
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }

    const [orders, linkedProducts] = await Promise.all([
      PurchaseOrder.find({ supplierId: supplier._id }).sort({ createdAt: -1 }),
      Product.find({ supplierId: supplier._id, isActive: { $ne: false } }),
    ]);

    const totalSpend = orders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);

    return res.status(200).json({
      success: true,
      data: {
        supplier,
        orders,
        linkedProducts,
        totalOrders: orders.length,
        totalSpend,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
