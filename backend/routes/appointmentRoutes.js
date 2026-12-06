/**
 * MediWise Healthcare Platform
 * Appointment Scheduling & Management Routes
 * Module: Phase 5
 */

const express = require('express');
const router = express.Router();
const {
  getAppointments,
  getAppointmentById,
  createAppointment,
  updateAppointment,
  cancelAppointment,
  deleteAppointment,
  getAppointmentReminders
} = require('../controllers/appointmentController');
const { protect } = require('../middleware/authMiddleware');

// All appointment routes require authenticated session
router.use(protect);

router.route('/')
  .get(getAppointments)
  .post(createAppointment);

router.patch('/:id/cancel', cancelAppointment);
router.get('/:id/reminders', getAppointmentReminders);

router.route('/:id')
  .get(getAppointmentById)
  .put(updateAppointment)
  .delete(deleteAppointment);

module.exports = router;
