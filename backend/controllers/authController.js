/**
 * MediWise Healthcare Platform
 * Authentication Controller (bcryptjs & JWT)
 * Module: Phase 3
 */

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool, query, isPostgres } = require('../config/db');
const smsService = require('../services/smsService');
const emailService = require('../services/emailService');

const OTP_EXPIRY_MINUTES = 5;
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_OTP_ATTEMPTS = 5;

function generateOtpCode() {
  return crypto.randomInt(100000, 1000000).toString();
}

function hashOtp(email, otp) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const normalizedOtp = String(otp || '').trim();
  return crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${normalizedEmail}:${normalizedOtp}`)
    .digest('hex');
}

function safeCompareHex(hexA, hexB) {
  if (typeof hexA !== 'string' || typeof hexB !== 'string') return false;
  const bufA = Buffer.from(hexA, 'utf8');
  const bufB = Buffer.from(hexB, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function formatDbTimestamp(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (isPostgres()) {
    return d.toISOString();
  }
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

function parseDbTimestamp(value) {
  if (value instanceof Date) return value;
  const str = String(value || '').trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(str)) {
    return new Date(`${str.replace(' ', 'T')}Z`);
  }
  return new Date(str);
}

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
        email_verified: Boolean(user.email_verified !== false),
        phone: user.phone,
        phone_verified: Boolean(user.phone_verified),
        sms_consent: Boolean(user.sms_consent),
        role: user.role
      }
    });
}

/**
 * @desc    Initiate registration with Gmail/email OTP verification (account created only after OTP succeeds)
 * @route   POST /api/auth/register
 * @access  Public
 */
async function register(req, res, next) {
  try {
    const { full_name, email, password, phone } = req.body;

    // 1. Reject existing registered users without creating duplicates
    const [existing] = await query('SELECT id, email_verified FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        code: 'EMAIL_ALREADY_REGISTERED',
        message: 'This email is already registered. Please log in.'
      });
    }

    const salt = await bcrypt.genSalt(12);
    const password_hash = await bcrypt.hash(password, salt);

    // Direct safe account creation when email OTP verification is disabled
    if (process.env.REQUIRE_EMAIL_OTP !== 'true') {
      const [result] = await query(
        'INSERT INTO users (full_name, email, email_verified, phone, password_hash, role) VALUES (?, ?, ?, ?, ?, ?)',
        [full_name, email, true, phone || null, password_hash, 'citizen']
      );

      const newUser = {
        id: result.insertId,
        full_name,
        email,
        email_verified: true,
        phone: phone || null,
        role: 'citizen'
      };

      return sendTokenResponse(newUser, 201, res, 'Account created successfully.');
    }

    // 2. Enforce resend cooldown if a recent pending verification exists
    const [pendingRows] = await query(
      'SELECT id, last_sent_at, resend_count FROM email_verifications WHERE email = ?',
      [email]
    );
    if (pendingRows.length > 0) {
      const lastSentMs = parseDbTimestamp(pendingRows[0].last_sent_at).getTime();
      const elapsedSec = Math.floor((Date.now() - lastSentMs) / 1000);
      if (Number.isFinite(elapsedSec) && elapsedSec >= 0 && elapsedSec < RESEND_COOLDOWN_SECONDS) {
        const retryAfterSeconds = RESEND_COOLDOWN_SECONDS - elapsedSec;
        return res.status(429).json({
          success: false,
          code: 'OTP_COOLDOWN',
          retryAfterSeconds,
          message: `A verification code was recently sent. Please check your inbox or wait ${retryAfterSeconds} seconds to resend.`
        });
      }
    }

    // 3. Generate and hash OTP (never store or return plaintext OTP)
    const otp = generateOtpCode();
    const otp_hash = hashOtp(email, otp);

    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);
    const nowDb = formatDbTimestamp(now);
    const expiresAtDb = formatDbTimestamp(expiresAt);

    let insertedPendingId = null;
    if (pendingRows.length > 0) {
      await query(
        `UPDATE email_verifications
         SET full_name = ?, phone = ?, password_hash = ?, otp_hash = ?, expires_at = ?, attempts = 0, resend_count = resend_count + 1, last_sent_at = ?
         WHERE email = ?`,
        [full_name, phone || null, password_hash, otp_hash, expiresAtDb, nowDb, email]
      );
    } else {
      const [insertRes] = await query(
        `INSERT INTO email_verifications (full_name, email, phone, password_hash, otp_hash, expires_at, attempts, resend_count, last_sent_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?)`,
        [full_name, email, phone || null, password_hash, otp_hash, expiresAtDb, nowDb]
      );
      insertedPendingId = insertRes.insertId || null;
    }

    // 4. Dispatch real OTP email
    const emailResult = await emailService.sendOtpEmail({
      to: email,
      fullName: full_name,
      otp,
      expiresMinutes: OTP_EXPIRY_MINUTES
    });

    if (!emailResult.success) {
      if (insertedPendingId) {
        await query('DELETE FROM email_verifications WHERE email = ?', [email]).catch(() => {});
      }
      return res.status(emailResult.statusCode || 502).json({
        success: false,
        message: emailResult.message || 'Failed to send verification OTP email.'
      });
    }

    return res.status(200).json({
      success: true,
      requiresVerification: true,
      message: `A 6-digit verification code has been sent to ${email}. Please enter it within ${OTP_EXPIRY_MINUTES} minutes.`,
      data: {
        email,
        expiresInSeconds: OTP_EXPIRY_MINUTES * 60,
        resendCooldownSeconds: RESEND_COOLDOWN_SECONDS
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Verify OTP and create/activate the user account
 * @route   POST /api/auth/verify-otp
 * @access  Public
 */
async function verifyEmailOtp(req, res, next) {
  try {
    const { email, otp } = req.body;

    const [existingUsers] = await query(
      'SELECT id, full_name, email, email_verified, role FROM users WHERE email = ?',
      [email]
    );
    if (existingUsers.length > 0 && existingUsers[0].email_verified) {
      return res.status(409).json({
        success: false,
        code: 'EMAIL_ALREADY_REGISTERED',
        message: 'This email is already registered. Please log in.'
      });
    }

    const [pendingRows] = await query(
      `SELECT id, full_name, email, phone, password_hash, otp_hash, expires_at, attempts
       FROM email_verifications
       WHERE email = ?`,
      [email]
    );

    if (pendingRows.length === 0) {
      return res.status(400).json({
        success: false,
        code: 'OTP_NOT_FOUND',
        message: 'No active verification request found for this email. Please sign up or request a new OTP.'
      });
    }

    const pending = pendingRows[0];

    if (pending.attempts >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        code: 'OTP_MAX_ATTEMPTS',
        message: 'Too many incorrect OTP attempts. Please request a new OTP.'
      });
    }

    const expiresMs = parseDbTimestamp(pending.expires_at).getTime();
    if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) {
      return res.status(400).json({
        success: false,
        code: 'OTP_EXPIRED',
        message: 'Verification code has expired (valid for 5 minutes). Please request a new OTP.'
      });
    }

    const submittedHash = hashOtp(email, otp);
    if (!safeCompareHex(pending.otp_hash, submittedHash)) {
      const nextAttempts = Number(pending.attempts || 0) + 1;
      await query('UPDATE email_verifications SET attempts = ? WHERE id = ?', [
        nextAttempts,
        pending.id
      ]);
      const remainingAttempts = Math.max(0, MAX_OTP_ATTEMPTS - nextAttempts);
      return res.status(400).json({
        success: false,
        code: remainingAttempts > 0 ? 'INVALID_OTP' : 'OTP_MAX_ATTEMPTS',
        remainingAttempts,
        message:
          remainingAttempts > 0
            ? `Invalid OTP code. ${remainingAttempts} attempt(s) remaining.`
            : 'Too many incorrect OTP attempts. Please request a new OTP.'
      });
    }

    // OTP valid: create or activate account atomically
    const conn = await pool.getConnection();
    let createdUser = null;
    try {
      await conn.beginTransaction();
      const [recheckUsers] = await conn.query(
        'SELECT id, full_name, email, email_verified, role FROM users WHERE email = ?',
        [email]
      );

      if (recheckUsers.length > 0) {
        if (recheckUsers[0].email_verified) {
          await conn.query('DELETE FROM email_verifications WHERE email = ?', [email]);
          await conn.commit();
          return res.status(409).json({
            success: false,
            code: 'EMAIL_ALREADY_REGISTERED',
            message: 'This email is already registered. Please log in.'
          });
        }
        await conn.query('UPDATE users SET email_verified = TRUE WHERE id = ?', [recheckUsers[0].id]);
        createdUser = {
          id: recheckUsers[0].id,
          full_name: recheckUsers[0].full_name,
          email: recheckUsers[0].email,
          email_verified: true,
          role: recheckUsers[0].role
        };
      } else {
        const [insertResult] = await conn.query(
          'INSERT INTO users (full_name, email, email_verified, phone, password_hash, role) VALUES (?, ?, ?, ?, ?, ?)',
          [pending.full_name, pending.email, true, pending.phone || null, pending.password_hash, 'citizen']
        );
        createdUser = {
          id: insertResult.insertId,
          full_name: pending.full_name,
          email: pending.email,
          email_verified: true,
          role: 'citizen'
        };
      }

      await conn.query('DELETE FROM email_verifications WHERE email = ?', [email]);
      await conn.commit();
    } catch (txErr) {
      await conn.rollback().catch(() => {});
      if (txErr.code === 'ER_DUP_ENTRY' || txErr.code === '23505') {
        return res.status(409).json({
          success: false,
          code: 'EMAIL_ALREADY_REGISTERED',
          message: 'This email is already registered. Please log in.'
        });
      }
      throw txErr;
    } finally {
      conn.release();
    }

    return res.status(201).json({
      success: true,
      message: 'Email verified and account created successfully. Please log in to continue.',
      user: createdUser
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Resend email verification OTP with cooldown & fresh 5-minute expiry
 * @route   POST /api/auth/resend-otp
 * @access  Public
 */
async function resendEmailOtp(req, res, next) {
  try {
    const { email } = req.body;

    const [existingUsers] = await query(
      'SELECT id, full_name, email, email_verified, phone, password_hash FROM users WHERE email = ?',
      [email]
    );
    if (existingUsers.length > 0 && existingUsers[0].email_verified) {
      return res.status(409).json({
        success: false,
        code: 'EMAIL_ALREADY_REGISTERED',
        message: 'This email is already registered. Please log in.'
      });
    }

    const [pendingRows] = await query(
      'SELECT id, full_name, last_sent_at, resend_count FROM email_verifications WHERE email = ?',
      [email]
    );

    if (pendingRows.length === 0 && existingUsers.length === 0) {
      return res.status(404).json({
        success: false,
        code: 'NO_PENDING_REGISTRATION',
        message: 'No pending registration found for this email. Please sign up first.'
      });
    }

    if (pendingRows.length > 0) {
      const lastSentMs = parseDbTimestamp(pendingRows[0].last_sent_at).getTime();
      const elapsedSec = Math.floor((Date.now() - lastSentMs) / 1000);
      if (Number.isFinite(elapsedSec) && elapsedSec >= 0 && elapsedSec < RESEND_COOLDOWN_SECONDS) {
        const retryAfterSeconds = RESEND_COOLDOWN_SECONDS - elapsedSec;
        return res.status(429).json({
          success: false,
          code: 'OTP_COOLDOWN',
          retryAfterSeconds,
          message: `Please wait ${retryAfterSeconds} seconds before requesting a new OTP.`
        });
      }
    }

    const otp = generateOtpCode();
    const otp_hash = hashOtp(email, otp);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);
    const nowDb = formatDbTimestamp(now);
    const expiresAtDb = formatDbTimestamp(expiresAt);

    let fullName = '';
    if (pendingRows.length > 0) {
      fullName = pendingRows[0].full_name;
      await query(
        `UPDATE email_verifications
         SET otp_hash = ?, expires_at = ?, attempts = 0, resend_count = resend_count + 1, last_sent_at = ?
         WHERE email = ?`,
        [otp_hash, expiresAtDb, nowDb, email]
      );
    } else {
      const unverifiedUser = existingUsers[0];
      fullName = unverifiedUser.full_name;
      await query(
        `INSERT INTO email_verifications (full_name, email, phone, password_hash, otp_hash, expires_at, attempts, resend_count, last_sent_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?)`,
        [
          unverifiedUser.full_name,
          unverifiedUser.email,
          unverifiedUser.phone || null,
          unverifiedUser.password_hash,
          otp_hash,
          expiresAtDb,
          nowDb
        ]
      );
    }

    const emailResult = await emailService.sendOtpEmail({
      to: email,
      fullName,
      otp,
      expiresMinutes: OTP_EXPIRY_MINUTES
    });

    if (!emailResult.success) {
      return res.status(emailResult.statusCode || 502).json({
        success: false,
        message: emailResult.message || 'Failed to resend verification OTP email.'
      });
    }

    return res.status(200).json({
      success: true,
      message: `A new 6-digit verification code has been sent to ${email}.`,
      data: {
        email,
        expiresInSeconds: OTP_EXPIRY_MINUTES * 60,
        resendCooldownSeconds: RESEND_COOLDOWN_SECONDS
      }
    });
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
      'SELECT id, full_name, email, email_verified, phone, phone_verified, sms_consent, password_hash, role, is_active FROM users WHERE email = ?',
      [email]
    );

    if (rows.length === 0) {
      const [pendingRows] = await query(
        'SELECT id, password_hash FROM email_verifications WHERE email = ?',
        [email]
      );
      if (pendingRows.length > 0) {
        const pendingMatch = await bcrypt.compare(password, pendingRows[0].password_hash);
        if (pendingMatch) {
          return res.status(403).json({
            success: false,
            code: 'EMAIL_NOT_VERIFIED',
            requiresVerification: true,
            email,
            message: 'Please verify your email address with the OTP sent to your inbox before logging in.'
          });
        }
      }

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

    // 4. Require email verification before issuing login session
    if (!user.email_verified) {
      return res.status(403).json({
        success: false,
        code: 'EMAIL_NOT_VERIFIED',
        requiresVerification: true,
        email: user.email,
        message: 'Your email address is not verified yet. Please complete OTP verification before logging in.'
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
      email_verified: Boolean(req.user.email_verified !== false),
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
  verifyEmailOtp,
  resendEmailOtp,
  login,
  logout,
  getMe,
  updateProfile,
  verifyMobile
};
