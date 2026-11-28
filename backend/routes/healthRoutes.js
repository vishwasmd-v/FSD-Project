/**
 * MediWise Healthcare Platform
 * Health & Diagnostics Routes
 * Module: Phase 3
 */

const express = require('express');
const router = express.Router();
const { testConnection } = require('../config/db');

router.get('/health', async (req, res) => {
  const dbStatus = await testConnection();

  res.status(dbStatus.success ? 200 : 503).json({
    success: dbStatus.success,
    service: 'MediWise Express Backend API',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    database: {
      status: dbStatus.success ? 'connected' : 'disconnected',
      serverVersion: dbStatus.serverVersion || null
    }
  });
});

module.exports = router;
