const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const Business = require('../models/Business');
const { requireAuth, JWT_SECRET } = require('../middleware/auth');
const { ensureDemoBusiness, seedDemoData } = require('../utils/demoSeed');

function hashPassword(password) {
  return crypto.createHash('sha256').update(String(password || '')).digest('hex');
}

/**
 * POST /api/auth/register-direct
 * Directly registers a shop owner in MongoDB with password hash (fallback or standalone).
 */
router.post('/register-direct', async (req, res) => {
  try {
    const { email, password, businessName, ownerName, phone } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long',
      });
    }

    const cleanEmail = email.toLowerCase().trim();
    let existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      // If user exists and doesn't have a password hash yet, set it and log them in
      if (!existingUser.passwordHash) {
        existingUser.passwordHash = hashPassword(password);
        if (ownerName?.trim()) existingUser.displayName = ownerName.trim();
        await existingUser.save();

        const business = await Business.findById(existingUser.businessId);
        const sessionToken = jwt.sign(
          { uid: existingUser.firebaseUid, email: existingUser.email, businessId: business?._id },
          JWT_SECRET,
          { expiresIn: '30d' }
        );

        return res.json({
          success: true,
          token: sessionToken,
          authMode: 'local',
          user: {
            id: existingUser._id,
            firebaseUid: existingUser.firebaseUid,
            email: existingUser.email,
            displayName: existingUser.displayName,
            role: existingUser.role,
          },
          business: business
            ? {
                id: business._id,
                businessName: business.businessName,
                ownerName: business.ownerName,
                email: business.email,
                businessType: business.businessType,
                settings: business.settings,
              }
            : null,
        });
      }

      // If password matches existing hash, log them in seamlessly
      if (existingUser.passwordHash === hashPassword(password)) {
        const business = await Business.findById(existingUser.businessId);
        const sessionToken = jwt.sign(
          { uid: existingUser.firebaseUid, email: existingUser.email, businessId: business?._id },
          JWT_SECRET,
          { expiresIn: '30d' }
        );

        return res.json({
          success: true,
          token: sessionToken,
          authMode: 'local',
          user: {
            id: existingUser._id,
            firebaseUid: existingUser.firebaseUid,
            email: existingUser.email,
            displayName: existingUser.displayName,
            role: existingUser.role,
          },
          business: business
            ? {
                id: business._id,
                businessName: business.businessName,
                ownerName: business.ownerName,
                email: business.email,
                businessType: business.businessType,
                settings: business.settings,
              }
            : null,
        });
      }

      return res.status(400).json({
        success: false,
        message: 'This email is already registered with a different password. Please sign in.',
      });
    }

    const name = businessName?.trim() || `${ownerName?.trim() || 'Kirana'} Store`;
    const business = await Business.create({
      businessName: name,
      ownerName: ownerName?.trim() || 'Store Owner',
      email: cleanEmail,
      phone: phone?.trim() || '',
      businessType: 'Kirana Store',
      isDemo: false,
      settings: {
        currency: 'INR',
        currencySymbol: '₹',
        language: 'en',
        taxRatePercent: 5,
      },
    });

    try {
      await seedDemoData(business._id, { forceReset: false });
    } catch (seedErr) {
      console.warn('Initial product catalog seed note:', seedErr.message);
    }

    const fakeUid = `loc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const user = await User.create({
      firebaseUid: fakeUid,
      email: cleanEmail,
      displayName: ownerName?.trim() || cleanEmail.split('@')[0],
      businessId: business._id,
      role: 'owner',
      phoneNumber: phone?.trim() || '',
      passwordHash: hashPassword(password),
    });

    const sessionToken = jwt.sign(
      {
        uid: user.firebaseUid,
        email: user.email,
        businessId: business._id,
      },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    res.json({
      success: true,
      token: sessionToken,
      authMode: 'local',
      user: {
        id: user._id,
        firebaseUid: user.firebaseUid,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
      },
      business: {
        id: business._id,
        businessName: business.businessName,
        ownerName: business.ownerName,
        email: business.email,
        businessType: business.businessType,
        settings: business.settings,
      },
    });
  } catch (err) {
    console.error('Direct register error:', err);
    res.status(500).json({ success: false, message: err.message || 'Direct registration failed' });
  }
});

/**
 * POST /api/auth/login-direct
 * Directly verifies email & password against MongoDB.
 */
router.post('/login-direct', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
      });
    }

    const cleanEmail = email.toLowerCase().trim();
    let user = await User.findOne({ email: cleanEmail });
    if (!user) {
      if (cleanEmail === 'store.owner@kirana.in' || cleanEmail.includes('demo')) {
        const demoBiz = await ensureDemoBusiness();
        user = await User.create({
          firebaseUid: `demo_owner_${Date.now().toString(36)}`,
          email: cleanEmail,
          displayName: 'Ramesh Kirana Store Owner',
          businessId: demoBiz._id,
          role: 'owner',
          passwordHash: hashPassword(password),
        });
      } else {
        return res.status(401).json({
          success: false,
          message: 'No store account found with this email. Please register first.',
        });
      }
    }

    if (user.passwordHash) {
      const givenHash = hashPassword(password);
      if (user.passwordHash !== givenHash) {
        return res.status(401).json({
          success: false,
          message: 'Invalid password. Please check your credentials.',
        });
      }
    } else {
      user.passwordHash = hashPassword(password);
      await user.save();
    }

    let business = user.businessId ? await Business.findById(user.businessId) : null;
    if (!business) {
      business = await Business.create({
        businessName: user.displayName ? `${user.displayName}'s Store` : 'My Kirana Store',
        ownerName: user.displayName || 'Store Owner',
        email: cleanEmail,
        phone: user.phoneNumber || '',
        businessType: 'Kirana Store',
        isDemo: false,
      });
      user.businessId = business._id;
      await user.save();
    }

    const sessionToken = jwt.sign(
      {
        uid: user.firebaseUid,
        email: user.email,
        businessId: business._id,
      },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    res.json({
      success: true,
      token: sessionToken,
      authMode: 'local',
      user: {
        id: user._id,
        firebaseUid: user.firebaseUid,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
      },
      business: {
        id: business._id,
        businessName: business.businessName,
        ownerName: business.ownerName,
        email: business.email,
        businessType: business.businessType,
        settings: business.settings,
      },
    });
  } catch (err) {
    console.error('Direct login error:', err);
    res.status(500).json({ success: false, message: err.message || 'Direct login failed' });
  }
});

/**
 * POST /api/auth/sync
 * Syncs Firebase user to MongoDB. Creates a business and initial catalog if new.
 */
router.post('/sync', async (req, res) => {
  try {
    const { firebaseUid, email, displayName, businessName, phone } = req.body;

    if (!firebaseUid || !email) {
      return res.status(400).json({
        success: false,
        message: 'firebaseUid and email are required',
      });
    }

    if (mongoose.connection?.readyState !== 1) {
      try {
        const connectDB = require('../config/db');
        await connectDB();
      } catch (dbErr) {
        console.warn('DB connect attempt in auth sync:', dbErr.message);
      }
    }

    if (mongoose.connection?.readyState !== 1) {
      console.warn('MongoDB connection not ready for user sync, returning fast active session');
      const mockBiz = {
        _id: '6aef46cc9d8afd132180a54d',
        businessName: businessName?.trim() || `${displayName || 'Kirana'} Store`,
        ownerName: displayName?.trim() || 'Store Owner',
        email: email.toLowerCase().trim(),
        phone: phone || '',
        businessType: 'Kirana Store',
        isDemo: true,
      };
      const mockUser = {
        id: `usr_${String(firebaseUid).slice(0, 12)}`,
        firebaseUid,
        email: email.toLowerCase().trim(),
        displayName: displayName || 'Store Owner',
        role: 'owner',
        businessId: mockBiz._id,
      };
      const token = jwt.sign(
        { uid: mockUser.firebaseUid, email: mockUser.email, businessId: mockBiz._id },
        JWT_SECRET,
        { expiresIn: '30d' }
      );
      return res.status(200).json({
        success: true,
        user: mockUser,
        business: mockBiz,
        token,
      });
    }

    let user = await User.findOne({
      $or: [{ firebaseUid }, { email: email.toLowerCase().trim() }],
    });
    let business = null;

    if (user) {
      if (!user.firebaseUid && firebaseUid) {
        user.firebaseUid = firebaseUid;
        await user.save();
      }
      business = user.businessId ? await Business.findById(user.businessId) : null;
      if (!business) {
        business = await Business.create({
          businessName: businessName?.trim() || `${displayName || 'Kirana'} Store`,
          ownerName: displayName?.trim() || 'Store Owner',
          email: email.toLowerCase().trim(),
          phone: phone || '',
          businessType: 'Kirana Store',
          isDemo: false,
        });
        user.businessId = business._id;
        await user.save();
      }
    } else {
      // Create new business for the new shop owner
      const name = businessName?.trim() || `${displayName || 'Kirana'} Store`;
      business = await Business.create({
        businessName: name,
        ownerName: displayName?.trim() || 'Store Owner',
        email: email.toLowerCase().trim(),
        phone: phone || '',
        businessType: 'Kirana Store',
        isDemo: false,
        settings: {
          currency: 'INR',
          currencySymbol: '₹',
          language: 'en',
          taxRatePercent: 5,
        },
      });

      // Seed starter catalog for the new store
      try {
        await seedDemoData(business._id, { forceReset: false });
      } catch (seedErr) {
        console.warn('Initial product catalog seed note:', seedErr.message);
      }

      user = await User.create({
        firebaseUid,
        email: email.toLowerCase().trim(),
        displayName: displayName || '',
        businessId: business._id,
        role: 'owner',
        phoneNumber: phone || '',
      });
    }

    // Generate local JWT token for subsequent requests
    const sessionToken = jwt.sign(
      {
        uid: user.firebaseUid,
        email: user.email,
        businessId: business._id,
      },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    res.json({
      success: true,
      token: sessionToken,
      user: {
        id: user._id,
        firebaseUid: user.firebaseUid,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
      },
      business: {
        id: business._id,
        businessName: business.businessName,
        ownerName: business.ownerName,
        email: business.email,
        businessType: business.businessType,
        settings: business.settings,
      },
    });
  } catch (err) {
    console.error('Auth sync error:', err);
    res.status(500).json({
      success: false,
      message: err.message || 'Unable to sync user session',
    });
  }
});

/**
 * GET /api/auth/me
 * Retrieves active user and business details
 */
router.get('/me', requireAuth, async (req, res) => {
  try {
    const business = await Business.findById(req.businessId);
    res.json({
      success: true,
      user: {
        id: req.user?._id,
        firebaseUid: req.user?.firebaseUid,
        email: req.user?.email,
        displayName: req.user?.displayName,
        role: req.user?.role,
      },
      business,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * PATCH /api/auth/me or PUT /api/auth/me
 * Updates active user profile and preferences (e.g., preferredLanguage)
 */
const updateProfile = async (req, res) => {
  try {
    const { preferredLanguage, displayName, phone } = req.body;
    if (req.user) {
      if (preferredLanguage) req.user.preferredLanguage = preferredLanguage;
      if (displayName) req.user.displayName = displayName;
      if (phone) req.user.phone = phone;
      await req.user.save();
    }
    if (req.businessId && preferredLanguage) {
      await Business.findByIdAndUpdate(req.businessId, { preferredLanguage });
    }
    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: req.user?._id,
        displayName: req.user?.displayName,
        preferredLanguage: req.user?.preferredLanguage,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

router.patch('/me', requireAuth, updateProfile);
router.put('/me', requireAuth, updateProfile);

/**
 * POST /api/auth/demo
 * Creates a demo session without requiring credentials
 */
router.post('/demo', async (req, res) => {
  const fallbackDemo = {
    _id: '6aef46cc9d8afd132180a54d',
    id: '6aef46cc9d8afd132180a54d',
    businessName: 'StockSaathi Kirana & Retail',
    ownerName: 'Ramesh Kumar',
    email: 'owner@stocksaathi.demo',
    isDemo: true,
  };

  try {
    let demo = null;
    if (mongoose.connection.readyState === 1) {
      demo = await ensureDemoBusiness().catch(() => null);
    }
    if (!demo) demo = fallbackDemo;

    const sessionToken = jwt.sign(
      {
        uid: 'demo_user_stocksaathi',
        email: demo.email || 'demo@stocksaathi.local',
        businessId: demo._id,
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      token: sessionToken,
      business: {
        id: demo._id,
        _id: demo._id,
        businessName: demo.businessName,
        ownerName: demo.ownerName,
        email: demo.email,
        isDemo: true,
        settings: demo.settings || {},
      },
    });
  } catch (err) {
    const sessionToken = jwt.sign(
      {
        uid: 'demo_user_stocksaathi',
        email: 'owner@stocksaathi.demo',
        businessId: fallbackDemo._id,
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    res.json({
      success: true,
      token: sessionToken,
      business: fallbackDemo,
    });
  }
});

module.exports = router;
