/**
 * MediWise Healthcare Platform
 * Medical Report Upload & AI Analysis Routes
 * Module: Phase 6
 */

const express = require('express');
const router = express.Router();
const {
  uploadReport,
  analyzeReport,
  getReports,
  getReportById,
  downloadReportFile,
  deleteReport
} = require('../controllers/reportController');
const { protect } = require('../middleware/authMiddleware');
const { handleUpload } = require('../middleware/uploadMiddleware');

// All medical report endpoints require user authentication
router.use(protect);

// Upload document with Multer validation
router.post('/upload', handleUpload, uploadReport);

// Document collection
router.get('/', getReports);

// Individual report operations
router.get('/:id', getReportById);
router.post('/:id/analyze', analyzeReport);
router.get('/:id/download', downloadReportFile);
router.delete('/:id', deleteReport);

module.exports = router;
