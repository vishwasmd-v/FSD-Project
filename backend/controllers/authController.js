/**
 * MediWise Healthcare Platform
 * Authentication Controller (bcryptjs & JWT)
 * Module: Phase 3
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const smsService = require('../services/smsService');

/**
 * Helper to resolve JWT secret safely (fails closed in production if unset)
 */
function getJwtSecret() {
  const secret = (process.env.JWT_SECRET || '').trim();
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  if (secret && !secret.includes('change_in_production')) {
    return secret;
  }
  if (isProd) {
    if (secret) return secret;
    throw new Error('JWT_SECRET environment variable is not configured in production.');
  }
  return secret || 'mediwise_super_secret_jwt_key_change_in_production_2026';
}

/**
 * Helper to generate JWT token
 */
function generateToken(user) {
  const secret = getJwtSecret();
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign(
    { id: user.id, role: user.role, email: user.email },
    secret,
    { expiresIn }
  );
}

/**
 * Helper to attach HTTP-only cookie
 */
function sendTokenResponse(user, statusCode, res, message) {
  const token = generateToken(user);
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';

  const cookieOptions = {
    expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/'
  };

  res.status(statusCode)
    .cookie('token', token, cookieOptions)
    .json({
      success: true,
      message,
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        phone: user.phone,
        phone_verified: Boolean(user.phone_verified),
        sms_consent: Boolean(user.sms_consent),
        role: user.role
      }
    });
}

/**
 * @desc    Register a new citizen user
 * @route   POST /api/auth/register
 * @access  Public
 */
async function register(req, res, next) {
  try {
    const { full_name, email, password, phone } = req.body;

    // 1. Check if user already exists
    const [existing] = await query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address is already registered.'
      });
    }

    // 2. Hash password with bcrypt cost factor 12
    const salt = await bcrypt.genSalt(12);
    const password_hash = await bcrypt.hash(password, salt);

    // 3. Insert into MySQL (role is enforced to 'citizen')
    const [result] = await query(
      'INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)',
      [full_name, email, phone || null, password_hash, 'citizen']
    );

    const newUser = {
      id: result.insertId,
      full_name,
      email,
      phone: phone || null,
      role: 'citizen'
    };

    sendTokenResponse(newUser, 201, res, 'User account registered successfully.');
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Authenticate user & get token
 * @route   POST /api/auth/login
 * @access  Public
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    // 1. Fetch user by email
    const [rows] = await query(
      'SELECT id, full_name, email, phone, phone_verified, sms_consent, password_hash, role, is_active FROM users WHERE email = ?',
      [email]
    );

    if (rows.length === 0) {
      // Generic message to avoid email enumeration
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const user = rows[0];

    // 2. Check if account is active
    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        message: 'Account has been deactivated. Please contact support.'
      });
    }

    // 3. Verify password hash with bcrypt
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    sendTokenResponse(user, 200, res, 'Signed in successfully.');
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Log out user & clear cookie
 * @route   POST /api/auth/logout
 * @access  Public
 */
function logout(req, res) {
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  res.cookie('token', 'none', {
    expires: new Date(Date.now() + 5 * 1000),
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/'
  });

  res.status(200).json({
    success: true,
    message: 'User logged out successfully.'
  });
}

/**
 * @desc    Get currently authenticated user profile
 * @route   GET /api/auth/me
 * @access  Private
 */
function getMe(req, res) {
  res.status(200).json({
    success: true,
    user: {
      ...req.user,
      phone_verified: Boolean(req.user.phone_verified),
      sms_consent: Boolean(req.user.sms_consent)
    }
  });
}

/**
 * @desc    Update user profile
 * @route   PUT /api/auth/profile
 * @access  Private
 */
async function updateProfile(req, res, next) {
  try {
    const { full_name, phone, sms_consent } = req.body;

    if (!full_name || full_name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Full name must be at least 2 characters.'
      });
    }

    const nextConsent = sms_consent !== undefined ? Boolean(sms_consent) : Boolean(req.user.sms_consent);
    const cleanedPhone = phone ? String(phone).trim() : null;
    const phoneChanged = cleanedPhone !== req.user.phone;
    const nextVerified = phoneChanged ? false : Boolean(req.user.phone_verified);
    const shouldSetConsentTimestamp = nextConsent && !Boolean(req.user.sms_consent);

    if (shouldSetConsentTimestamp) {
      await query(
        `UPDATE users SET
          full_name = ?,
          phone = ?,
          phone_verified = ?,
          sms_consent = ?,
          sms_consent_at = NOW()
         WHERE id = ?`,
        [full_name.trim(), cleanedPhone, nextVerified, nextConsent, req.user.id]
      );
    } else {
      await query(
        `UPDATE users SET
          full_name = ?,
          phone = ?,
          phone_verified = ?,
          sms_consent = ?
         WHERE id = ?`,
        [full_name.trim(), cleanedPhone, nextVerified, nextConsent, req.user.id]
      );
    }

    const [updated] = await query(
      'SELECT id, full_name, email, phone, phone_verified, sms_consent, role FROM users WHERE id = ?',
      [req.user.id]
    );

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: {
        ...updated[0],
        phone_verified: Boolean(updated[0].phone_verified),
        sms_consent: Boolean(updated[0].sms_consent)
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Verify patient mobile number & record explicit SMS notification consent
 * @route   POST /api/auth/verify-mobile
 * @access  Private
 */
async function verifyMobile(req, res, next) {
  try {
    const { phone, sms_consent, smsConsent } = req.body;
    const normalized = smsService.normalizeIndianMobile(phone);

    if (!normalized) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid 10-digit Indian mobile number (starting with 6-9).'
      });
    }

    const consentVal = sms_consent !== undefined ? Boolean(sms_consent) : (smsConsent !== undefined ? Boolean(smsConsent) : true);
    const tenDigitPhone = `+91${normalized.slice(2)}`;

    if (consentVal) {
      await query(
        `UPDATE users SET
          phone = ?,
          phone_verified = TRUE,
          sms_consent = TRUE,
          sms_consent_at = NOW()
         WHERE id = ?`,
        [tenDigitPhone, req.user.id]
      );
    } else {
      await query(
        `UPDATE users SET
          phone = ?,
          phone_verified = TRUE,
          sms_consent = FALSE
         WHERE id = ?`,
        [tenDigitPhone, req.user.id]
      );
    }

    const [updated] = await query(
      'SELECT id, full_name, email, phone, phone_verified, sms_consent, role FROM users WHERE id = ?',
      [req.user.id]
    );

    res.status(200).json({
      success: true,
      message: 'Mobile number verified successfully.',
      user: {
        ...updated[0],
        phone_verified: Boolean(updated[0].phone_verified),
        sms_consent: Boolean(updated[0].sms_consent)
      }
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  generateToken,
  register,
  login,
  logout,
  getMe,
  updateProfile,
  verifyMobile
};
