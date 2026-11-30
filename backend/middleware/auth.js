const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const firebaseAdmin = require('../config/firebaseAdmin');
const User = require('../models/User');
const Business = require('../models/Business');
const { ensureDemoBusiness } = require('../utils/demoSeed');

const JWT_SECRET = process.env.JWT_SECRET || 'stocksaathi_jwt_default_secret_2026';

/**
 * Verifies authentication token (Firebase ID token or local JWT token)
 * and attaches user and businessId to req.
 */
const requireAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    let token = '';
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication token required',
      });
    }

    let decodedUid = null;
    let decodedEmail = null;

    // Try Firebase token verification if admin is initialized
    if (firebaseAdmin) {
      try {
        const decoded = await firebaseAdmin.auth().verifyIdToken(token);
        decodedUid = decoded.uid;
        decodedEmail = decoded.email;
      } catch (fbErr) {
        // Fall back to local JWT check
      }
    }

    let decodedPayload = null;

    // Try local JWT if Firebase check didn't resolve or was not configured
    if (!decodedUid) {
      try {
        decodedPayload = jwt.verify(token, JWT_SECRET);
        decodedUid = decodedPayload.uid || decodedPayload.firebaseUid || decodedPayload.id;
        decodedEmail = decodedPayload.email;
      } catch (jwtErr) {
        // Token could not be verified by either method
        return res.status(401).json({
          success: false,
          message: 'Invalid or expired authentication token',
        });
      }
    }

    let user = null;
    const isDbReady = mongoose.connection?.readyState === 1;

    if (isDbReady) {
      user = await User.findOne({ firebaseUid: decodedUid }).populate('businessId');
      if (!user && decodedEmail) {
        user = await User.findOne({ email: decodedEmail.toLowerCase() }).populate('businessId');
      }
    }

    if (!user) {
      // Auto-provision demo / local user if business ID is present or it is the demo session
      if (
        decodedUid === 'demo_user_stocksaathi' ||
        decodedEmail === 'demo@stocksaathi.local' ||
        decodedPayload?.businessId ||
        !isDbReady
      ) {
        const demoBiz = await ensureDemoBusiness();
        const bId = decodedPayload?.businessId || demoBiz?._id || '6aef46cc9d8afd132180a54d';
        if (isDbReady) {
          user = await User.findOneAndUpdate(
            { firebaseUid: decodedUid || 'demo_user_stocksaathi' },
            {
              firebaseUid: decodedUid || 'demo_user_stocksaathi',
              email: decodedEmail || 'demo@stocksaathi.local',
              displayName: 'Store Owner',
              role: 'owner',
              businessId: bId,
            },
            { upsert: true, new: true }
          ).populate('businessId');
        } else {
          user = {
            _id: 'demo_user_stocksaathi',
            firebaseUid: decodedUid || 'demo_user_stocksaathi',
            email: decodedEmail || 'demo@stocksaathi.local',
            displayName: 'Store Owner',
            role: 'owner',
            businessId: { _id: bId },
          };
        }
      }
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User profile not found. Please sync your account.',
      });
    }

    req.user = user;
    req.businessId = user.businessId?._id || user.businessId;
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    res.status(401).json({
      success: false,
      message: 'Authentication failed',
    });
  }
};

/**
 * Optional authentication: if token is present, resolves user;
 * otherwise resolves business from x-business-id header or canonical demo business.
 */
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      let decodedUid = null;

      if (firebaseAdmin) {
        try {
          const decoded = await firebaseAdmin.auth().verifyIdToken(token);
          decodedUid = decoded.uid;
        } catch (_) {}
      }

      if (!decodedUid) {
        try {
          const decoded = jwt.verify(token, JWT_SECRET);
          decodedUid = decoded.uid || decoded.firebaseUid || decoded.id;
        } catch (_) {}
      }

      if (decodedUid && mongoose.connection?.readyState === 1) {
        const user = await User.findOne({ firebaseUid: decodedUid }).populate('businessId');
        if (user) {
          req.user = user;
          req.businessId = user.businessId?._id || user.businessId;
          return next();
        }
      }
    }

    // Fall back to x-business-id header or demo business
    const clientBizId = req.headers['x-business-id'] || req.query.businessId;
    if (clientBizId && clientBizId.match(/^[0-9a-fA-F]{24}$/)) {
      if (mongoose.connection?.readyState === 1) {
        const biz = await Business.findById(clientBizId);
        if (biz) {
          req.businessId = biz._id;
          return next();
        }
      } else {
        req.businessId = clientBizId;
        return next();
      }
    }

    const demo = await ensureDemoBusiness();
    req.businessId = demo?._id || '6aef46cc9d8afd132180a54d';
    next();
  } catch (err) {
    next();
  }
};

module.exports = {
  requireAuth,
  optionalAuth,
  JWT_SECRET,
};
