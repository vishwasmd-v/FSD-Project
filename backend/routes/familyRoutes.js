/**
 * MediWise Healthcare Platform
 * Family Member Management Routes
 * Module: Phase 5
 */

const express = require('express');
const router = express.Router();
const {
  getFamilyMembers,
  getFamilyMemberById,
  createFamilyMember,
  updateFamilyMember,
  deleteFamilyMember
} = require('../controllers/familyController');
const { protect } = require('../middleware/authMiddleware');

// All family member routes require authenticated session
router.use(protect);

router.route('/')
  .get(getFamilyMembers)
  .post(createFamilyMember);

router.route('/:id')
  .get(getFamilyMemberById)
  .put(updateFamilyMember)
  .delete(deleteFamilyMember);

module.exports = router;
