/**
 * MediWise Healthcare Platform
 * Input Validation & Security Sanitization Middleware
 * Module: Phase 3
 */

function validateRegister(req, res, next) {
  const { full_name, email, password, phone } = req.body;

  if (!full_name || typeof full_name !== 'string' || full_name.trim().length < 2) {
    return res.status(400).json({
      success: false,
      message: 'Full name is required and must be at least 2 characters long.'
    });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailRegex.test(email.trim().toLowerCase())) {
    return res.status(400).json({
      success: false,
      message: 'A valid email address is required.'
    });
  }

  if (!password || typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({
      success: false,
      message: 'Password must be at least 8 characters long.'
    });
  }

  // Password complexity: at least one letter and one digit
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  if (!hasLetter || !hasDigit) {
    return res.status(400).json({
      success: false,
      message: 'Password must contain at least one letter and one number for healthcare data security.'
    });
  }

  // Enforce role safety: Public registration CANNOT self-assign privileged roles!
  // Force role to 'citizen' regardless of what client payload sends
  req.body.role = 'citizen';

  // Sanitize
  req.body.full_name = full_name.trim();
  req.body.email = email.trim().toLowerCase();
  if (phone) req.body.phone = String(phone).trim();

  next();
}

function validateLogin(req, res, next) {
  const { email, password } = req.body;

  if (!email || typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Email address is required.'
    });
  }

  if (!password || typeof password !== 'string' || !password) {
    return res.status(400).json({
      success: false,
      message: 'Password is required.'
    });
  }

  req.body.email = email.trim().toLowerCase();
  next();
}

function validateVerifyOtp(req, res, next) {
  const { email, otp } = req.body;

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || typeof email !== 'string' || !emailRegex.test(email.trim().toLowerCase())) {
    return res.status(400).json({
      success: false,
      message: 'A valid email address is required.'
    });
  }

  const cleanedOtp = typeof otp === 'string' || typeof otp === 'number' ? String(otp).trim() : '';
  if (!/^\d{6}$/.test(cleanedOtp)) {
    return res.status(400).json({
      success: false,
      message: 'Please enter a valid 6-digit verification code.'
    });
  }

  req.body.email = email.trim().toLowerCase();
  req.body.otp = cleanedOtp;
  next();
}

function validateResendOtp(req, res, next) {
  const { email } = req.body;

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || typeof email !== 'string' || !emailRegex.test(email.trim().toLowerCase())) {
    return res.status(400).json({
      success: false,
      message: 'A valid email address is required.'
    });
  }

  req.body.email = email.trim().toLowerCase();
  next();
}

module.exports = {
  validateRegister,
  validateLogin,
  validateVerifyOtp,
  validateResendOtp
};
