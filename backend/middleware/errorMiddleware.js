/**
 * MediWise Healthcare Platform
 * Centralized Error Handling Middleware
 * Module: Phase 3
 */

function notFound(req, res, next) {
  const error = new Error(`Resource not found - ${req.originalUrl}`);
  res.status(404);
  next(error);
}

function errorHandler(err, req, res, next) {
  // If status is still 200, set to 500
  const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  
  // Clean, secure error response
  res.status(statusCode).json({
    success: false,
    message: err.message || 'An unexpected server error occurred.',
    // Never leak stack traces in production or expose sensitive details
    ...(process.env.NODE_ENV === 'development' ? { stack: err.stack } : {})
  });
}

module.exports = {
  notFound,
  errorHandler
};
