/**
 * MediWise Healthcare Platform
 * Prescription & Medication Routes
 * Module: Phase 5
 */

const express = require('express');
const router = express.Router();
const {
  getPrescriptions,
  getPrescriptionById,
  createPrescription,
  updatePrescription,
  deletePrescription
} = require('../controllers/prescriptionController');
const { protect } = require('../middleware/authMiddleware');

// All prescription routes require authenticated session
router.use(protect);

router.route('/')
  .get(getPrescriptions)
  .post(createPrescription);

router.route('/:id')
  .get(getPrescriptionById)
  .put(updatePrescription)
  .delete(deletePrescription);

module.exports = router;
