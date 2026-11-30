const mongoose = require('mongoose');
const Business = require('../models/Business');
const { ensureDemoBusiness, seedDemoData } = require('../utils/demoSeed');

// Initialize or validate the stable public demo business
const initDemoBusiness = async (req, res) => {
  const fallbackDemo = {
    _id: '6aef46cc9d8afd132180a54d',
    id: '6aef46cc9d8afd132180a54d',
    businessName: 'StockSaathi Kirana & Retail',
    ownerName: 'Ramesh Kumar',
    phone: '9876543210',
    email: 'owner@stocksaathi.demo',
    businessType: 'Kirana Store',
    currency: 'INR',
    preferredLanguage: 'English',
    isDemo: true,
  };

  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({
        success: true,
        initialized: true,
        offline: true,
        data: fallbackDemo,
      });
    }

    const requestedId =
      req.query.businessId ||
      req.body?.businessId ||
      req.headers['x-business-id'];

    if (requestedId && mongoose.Types.ObjectId.isValid(requestedId)) {
      const existing = await Business.findById(requestedId);
      if (existing) {
        await seedDemoData(existing._id, { forceReset: false }).catch(() => {});
        return res.status(200).json({
          success: true,
          validated: true,
          data: existing,
        });
      }
    }

    const demoBusiness = await ensureDemoBusiness();
    await seedDemoData(demoBusiness._id, { forceReset: false }).catch(() => {});

    return res.status(200).json({
      success: true,
      initialized: true,
      data: demoBusiness,
    });
  } catch (error) {
    console.warn('Demo business init notice (using fast fallback):', error.message);
    return res.status(200).json({
      success: true,
      initialized: true,
      offline: true,
      data: fallbackDemo,
    });
  }
};

// Register a new business
const registerBusiness = async (req, res) => {
  try {
    const {
      businessName,
      businessType,
      ownerName,
      phone,
      email,
      address,
      gstNumber,
      preferredLanguage,
      currency,
    } = req.body;

    if (!businessName || !ownerName) {
      return res.status(400).json({
        success: false,
        message: 'Business name and owner name are required',
      });
    }

    const business = await Business.create({
      businessName,
      businessType,
      ownerName,
      phone,
      email,
      address,
      gstNumber,
      preferredLanguage,
      currency,
    });

    return res.status(201).json({
      success: true,
      message: 'Business registered successfully',
      data: business,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get all businesses
const getBusinesses = async (req, res) => {
  try {
    const businesses = await Business.find().sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: businesses.length,
      data: businesses,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get single business by ID
const getBusinessById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid business ID',
      });
    }

    const business = await Business.findById(id);
    if (!business) {
      return res.status(404).json({
        success: false,
        message: 'Business not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: business,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Update business profile & settings
const updateBusiness = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid business ID',
      });
    }

    const allowedFields = [
      'businessName',
      'businessType',
      'ownerName',
      'phone',
      'email',
      'address',
      'gstNumber',
      'preferredLanguage',
      'currency',
      'confirmationMode',
      'allowNegativeStock',
      'lowStockAlertEnabled',
      'expiryAlertDays',
    ];

    const updates = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    if (updates.preferredLanguage) {
      const langNorm = {
        en: 'English',
        english: 'English',
        te: 'Telugu',
        telugu: 'Telugu',
        hi: 'Hindi',
        hindi: 'Hindi',
      };
      updates.preferredLanguage =
        langNorm[String(updates.preferredLanguage).toLowerCase()] || updates.preferredLanguage;
    }

    const business = await Business.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    if (!business) {
      return res.status(404).json({
        success: false,
        message: 'Business not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Store settings updated successfully',
      data: business,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Reset demo data for a business
const resetDemoBusinessData = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid business ID',
      });
    }

    const business = await Business.findById(id);
    if (!business) {
      return res.status(404).json({
        success: false,
        message: 'Business not found',
      });
    }

    const stats = await seedDemoData(business._id, { forceReset: true });
    return res.status(200).json({
      success: true,
      message: 'Demo business data has been reset to initial state.',
      data: stats,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  initDemoBusiness,
  registerBusiness,
  getBusinesses,
  getBusinessById,
  updateBusiness,
  resetDemoBusinessData,
};
