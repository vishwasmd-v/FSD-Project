/**
 * MediWise Healthcare Platform
 * Hospital Finder & Recommendations Routes
 * Module: Phase 4
 */

const express = require('express');
const router = express.Router();
const {
  getHospitals,
  getRecommendations,
  getHospitalById,
  getCitiesAndLocalities,
  getSpecialties,
  getHospitalTreatments,
  syncGooglePlaces
} = require('../controllers/hospitalController');
const { protect, authorize } = require('../middleware/authMiddleware');

// Public Directory & Recommendations (Must be placed before /:id)
router.get('/', getHospitals);
router.get('/recommendations', getRecommendations);
router.get('/directory/cities', getCitiesAndLocalities);
router.get('/directory/specialties', getSpecialties);

// Hospital details and treatment pricing
router.get('/:id', getHospitalById);
router.get('/:id/treatments', getHospitalTreatments);

// Administrative / Privileged Actions (Protected)
router.post('/:id/sync-places', protect, authorize('hospital_admin'), syncGooglePlaces);

module.exports = router;
