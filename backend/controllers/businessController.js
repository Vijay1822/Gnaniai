
  const Business = require('../models/Business');

  // Register a new business
  const registerBusiness = async (req, res) => {
    try {
      const {
        businessName,
        businessType,
        ownerName,
        phone,
        address,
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
        address,
        preferredLanguage,
        currency,
      });

      res.status(201).json({
        success: true,
        message: 'Business registered successfully',
        data: business,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  };

  // Get all businesses
  const getBusinesses = async (req, res) => {
    try {
      const businesses = await Business.find().sort({ createdAt: -1 });

      res.status(200).json({
        success: true,
        count: businesses.length,
        data: businesses,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  };

  module.exports = {
    registerBusiness,
    getBusinesses,
  };
