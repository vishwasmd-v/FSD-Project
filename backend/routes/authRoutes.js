/**
 * MediWise Healthcare Platform
 * Authentication Routes
 * Module: Phase 3
 */

const express = require('express');
const router = express.Router();
const {
  register,
  verifyEmailOtp,
  resendEmailOtp,
  login,
  logout,
  getMe,
  updateProfile,
  verifyMobile
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const {
  validateRegister,
  validateLogin,
  validateVerifyOtp,
  validateResendOtp
} = require('../middleware/validationMiddleware');
const { authLimiter } = require('../middleware/rateLimiter');

// Public Auth Endpoints with rate limiting and input validation
router.post('/register', authLimiter, validateRegister, register);
router.post('/verify-otp', authLimiter, validateVerifyOtp, verifyEmailOtp);
router.post('/resend-otp', authLimiter, validateResendOtp, resendEmailOtp);
router.post('/login', authLimiter, validateLogin, login);
router.post('/logout', logout);

// Protected User Endpoints (JWT required)
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);
router.post('/verify-mobile', protect, verifyMobile);

module.exports = router;
