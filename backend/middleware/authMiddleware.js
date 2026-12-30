/**
 * MediWise Healthcare Platform
 * JWT Authentication & Authorization Middleware
 * Module: Phase 3
 */

const jwt = require('jsonwebtoken');
const { query } = require('../config/db');

/**
 * Protect routes: Validates JWT token and loads authenticated user from MySQL
 */
async function protect(req, res, next) {
  let token;

  // 1. Check Authorization header: Bearer <token>
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  } 
  // 2. Fallback to HTTP-only cookie
  else if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. Authentication token is missing.'
    });
  }

  try {
    // Verify JWT
    const secret = (process.env.JWT_SECRET || '').trim();
    const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
    if (isProd && !secret) {
      throw new Error('JWT_SECRET is missing in production environment.');
    }
    const decoded = jwt.verify(token, secret || 'mediwise_super_secret_jwt_key_change_in_production_2026');

    // Fetch user from database to ensure account is active, verified, and valid
    const [rows] = await query(
      'SELECT id, full_name, email, email_verified, phone, phone_verified, sms_consent, role, is_active, created_at FROM users WHERE id = ?',
      [decoded.id]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'The user belonging to this token no longer exists.'
      });
    }

    const user = rows[0];

    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        message: 'This account has been deactivated. Contact support.'
      });
    }

    if (!user.email_verified) {
      return res.status(403).json({
        success: false,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Please verify your email address before accessing protected features.'
      });
    }

    // Attach user object to request and prevent shared browser/proxy caching of user-private responses
    req.user = user;
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Your session has expired. Please sign in again.'
      });
    }
    return res.status(401).json({
      success: false,
      message: 'Invalid authentication token.'
    });
  }
}

/**
 * Restricts access to specified roles (e.g. 'doctor', 'hospital_admin')
 * @param  {...string} roles 
 */
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Access restricted to authorized roles (${roles.join(', ')}). Your role: ${req.user ? req.user.role : 'unauthenticated'}.`
      });
    }
    next();
  };
}

const ALLOWED_OWNED_TABLES = new Set([
  'family_members',
  'appointments',
  'prescriptions',
  'medical_reports',
  'notifications'
]);

/**
 * Enforces ownership: Verifies that the requested resource belongs to req.user.id
 * Prevents cross-user data tampering or unauthorized snooping across all roles.
 * @param {string} tableName - Database table name
 * @param {string} idParam - Request param name (e.g. 'id')
 */
function requireOwnership(tableName, idParam = 'id') {
  return async (req, res, next) => {
    if (!ALLOWED_OWNED_TABLES.has(tableName)) {
      return res.status(500).json({ success: false, message: 'Invalid resource table configuration.' });
    }

    const resourceId = req.params[idParam];

    if (!resourceId) {
      return res.status(400).json({ success: false, message: 'Resource ID is required.' });
    }

    try {
      const [rows] = await query(
        `SELECT user_id FROM ${tableName} WHERE id = ?`,
        [resourceId]
      );

      if (rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Resource not found.' });
      }

      // Strictly enforce record owner match regardless of role
      if (Number(rows[0].user_id) !== Number(req.user.id)) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: You do not have permission to access or modify this record.'
        });
      }

      next();
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Ownership verification failed.' });
    }
  };
}

module.exports = {
  protect,
  authorize,
  requireOwnership
};
