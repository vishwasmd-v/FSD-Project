/**
 * MediWise Healthcare Platform
 * Rate Limiting Middleware (Security Layer)
 * Module: Phase 3
 */

const rateLimit = require('express-rate-limit');

// Auth rate limiter: Max 15 attempts per 15 minutes per IP to prevent brute-force
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // 20 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts from this IP. Please try again after 15 minutes.'
  }
});

// General API rate limiter: Max 200 requests per 15 minutes
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests created from this IP, please try again after 15 minutes.'
  }
});

module.exports = {
  authLimiter,
  apiLimiter
};
