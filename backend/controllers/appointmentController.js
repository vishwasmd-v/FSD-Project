/**
 * MediWise Healthcare Platform
 * Appointment Scheduling & Management Controller
 * Module: Phase 5
 *
 * Responsibilities:
 * - Schedule, list, reschedule, update status, and cancel appointments.
 * - Strict tenant isolation (users can only access appointments for their own family).
 * - Validates family member ownership and hospital existence.
 * - Compatible with Next.js frontend state structure.
 */

const { query } = require('../config/db');

/**
 * Normalizes appointment object to provide camelCase and snake_case compatibility
 */
function formatAppointment(row) {
  const dateStr = row.appointment_date 
    ? (typeof row.appointment_date === 'string' ? row.appointment_date.substring(0, 10) : new Date(row.appointment_date).toISOString().substring(0, 10))
    : '';

  return {
    id: row.id,
    user_id: row.user_id,
    memberId: row.member_id,
    member_id: row.member_id,
    memberName: row.member_name,
    member_name: row.member_name,
    relationship: row.relationship,
    isElderly: Boolean(row.is_elderly),
    is_elderly: Boolean(row.is_elderly),
    hospitalId: row.hospital_id,
    hospital_id: row.hospital_id,
    hospitalName: row.hospital_name,
    hospital_name: row.hospital_name,
    hospitalAddress: row.hospital_address || `${row.hospital_locality || ''}, ${row.hospital_city || ''}`.trim(),
    hospital_address: row.hospital_address || '',
    hospitalLocality: row.hospital_locality,
    hospitalCity: row.hospital_city,
    doctorName: row.doctor_name,
    doctor_name: row.doctor_name,
    specialty: row.specialty,
    appointmentDate: dateStr,
    appointment_date: dateStr,
    timeSlot: row.time_slot,
    time_slot: row.time_slot,
    status: row.status,
    reasonForVisit: row.reason_for_visit || '',
    reason_for_visit: row.reason_for_visit || '',
    notes: row.notes || '',
    reminderEnabled: Boolean(row.reminder_enabled),
    reminder_enabled: Boolean(row.reminder_enabled),
    reminderFrequency: row.reminder_frequency,
    reminder_frequency: row.reminder_frequency,
    caregiverAssisted: Boolean(row.caregiver_assisted),
    caregiver_assisted: Boolean(row.caregiver_assisted),
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

/**
 * @desc    Get all appointments for authenticated user (with optional filters)
 * @route   GET /api/appointments
 * @access  Private
 */
async function getAppointments(req, res, next) {
  try {
    const { member_id, memberId, status } = req.query;
    const targetMember = member_id || memberId;

    let sql = `
      SELECT 
        a.*,
        fm.full_name AS member_name,
        fm.relationship,
        fm.is_elderly,
        h.name AS hospital_name,
        h.address AS hospital_address,
        h.locality AS hospital_locality,
        h.city AS hospital_city
      FROM appointments a
      JOIN family_members fm ON a.member_id = fm.id
      JOIN hospitals h ON a.hospital_id = h.id
      WHERE a.user_id = ?
    `;
    const params = [req.user.id];

    if (targetMember && targetMember !== 'all') {
      sql += ' AND a.member_id = ?';
      params.push(parseInt(targetMember, 10));
    }

    if (status && status !== 'all') {
      sql += ' AND LOWER(a.status) = LOWER(?)';
      params.push(status.trim());
    }

    sql += ' ORDER BY a.appointment_date ASC, a.time_slot ASC';

    const [rows] = await query(sql, params);
    const formatted = rows.map(formatAppointment);

    res.status(200).json({
      success: true,
      count: formatted.length,
      data: formatted
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Get single appointment by ID
 * @route   GET /api/appointments/:id
 * @access  Private
 */
async function getAppointmentById(req, res, next) {
  try {
    const aptId = parseInt(req.params.id, 10);
    if (isNaN(aptId)) {
      return res.status(400).json({ success: false, message: 'Invalid appointment ID.' });
    }

    const sql = `
      SELECT 
        a.*,
        fm.full_name AS member_name,
        fm.relationship,
        fm.is_elderly,
        h.name AS hospital_name,
        h.address AS hospital_address,
        h.locality AS hospital_locality,
        h.city AS hospital_city
      FROM appointments a
      JOIN family_members fm ON a.member_id = fm.id
      JOIN hospitals h ON a.hospital_id = h.id
      WHERE a.id = ? AND a.user_id = ?
    `;

    const [rows] = await query(sql, [aptId, req.user.id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    res.status(200).json({
      success: true,
      data: formatAppointment(rows[0])
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Book / Schedule a new appointment
 * @route   POST /api/appointments
 * @access  Private
 */
async function createAppointment(req, res, next) {
  try {
    const {
      member_id,
      memberId,
      hospital_id,
      hospitalId,
      doctor_name,
      doctorName,
      specialty,
      appointment_date,
      appointmentDate,
      time_slot,
      timeSlot,
      reason_for_visit,
      reasonForVisit,
      notes,
      reminder_enabled,
      reminderEnabled,
      reminder_frequency,
      reminderFrequency,
      caregiver_assisted,
      caregiverAssisted
    } = req.body;

    const targetMemberId = parseInt(member_id || memberId, 10);
    const targetHospitalId = parseInt(hospital_id || hospitalId, 10);
    const doctor = (doctor_name || doctorName || '').trim();
    const dept = (specialty || '').trim();
    const date = (appointment_date || appointmentDate || '').trim();
    const slot = (time_slot || timeSlot || '').trim();

    if (!targetMemberId || isNaN(targetMemberId)) {
      return res.status(400).json({ success: false, message: 'A valid family member ID is required.' });
    }

    if (!targetHospitalId || isNaN(targetHospitalId)) {
      return res.status(400).json({ success: false, message: 'A valid hospital ID is required.' });
    }

    if (!doctor) {
      return res.status(400).json({ success: false, message: 'Doctor name is required.' });
    }

    if (!dept) {
      return res.status(400).json({ success: false, message: 'Medical specialty is required.' });
    }

    if (!date) {
      return res.status(400).json({ success: false, message: 'Appointment date is required (YYYY-MM-DD).' });
    }

    if (!slot) {
      return res.status(400).json({ success: false, message: 'Time slot is required.' });
    }

    // 1. Verify family member ownership
    const [memberRows] = await query(
      'SELECT id, full_name, relationship FROM family_members WHERE id = ? AND user_id = ?',
      [targetMemberId, req.user.id]
    );

    if (memberRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Family member profile not found or access denied.' });
    }

    // 2. Verify hospital existence
    const [hospitalRows] = await query(
      'SELECT id, name FROM hospitals WHERE id = ?',
      [targetHospitalId]
    );

    if (hospitalRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Hospital facility not found.' });
    }

    // Reminders & Flags
    const isReminderOn = reminder_enabled !== undefined ? Boolean(reminder_enabled) : (reminderEnabled !== undefined ? Boolean(reminderEnabled) : true);
    const validFrequencies = ['24 Hours Before', '2 Hours Before', 'Both'];
    const frequency = validFrequencies.includes(reminder_frequency || reminderFrequency) 
      ? (reminder_frequency || reminderFrequency) 
      : 'Both';
    const isCaregiverAssisted = caregiver_assisted !== undefined ? Boolean(caregiver_assisted) : (caregiverAssisted !== undefined ? Boolean(caregiverAssisted) : false);

    const [insertResult] = await query(
      `INSERT INTO appointments (
        user_id, member_id, hospital_id, doctor_name, specialty, 
        appointment_date, time_slot, status, reason_for_visit, notes, 
        reminder_enabled, reminder_frequency, caregiver_assisted
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Upcoming', ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        targetMemberId,
        targetHospitalId,
        doctor,
        dept,
        date,
        slot,
        reason_for_visit || reasonForVisit || null,
        notes || null,
        isReminderOn,
        frequency,
        isCaregiverAssisted
      ]
    );

    const sqlCreated = `
      SELECT 
        a.*,
        fm.full_name AS member_name,
        fm.relationship,
        fm.is_elderly,
        h.name AS hospital_name,
        h.address AS hospital_address,
        h.locality AS hospital_locality,
        h.city AS hospital_city
      FROM appointments a
      JOIN family_members fm ON a.member_id = fm.id
      JOIN hospitals h ON a.hospital_id = h.id
      WHERE a.id = ?
    `;

    const [createdRows] = await query(sqlCreated, [insertResult.insertId]);

    res.status(201).json({
      success: true,
      message: 'Appointment scheduled successfully.',
      data: formatAppointment(createdRows[0])
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Update appointment details or reschedule
 * @route   PUT /api/appointments/:id
 * @access  Private
 */
async function updateAppointment(req, res, next) {
  try {
    const aptId = parseInt(req.params.id, 10);
    if (isNaN(aptId)) {
      return res.status(400).json({ success: false, message: 'Invalid appointment ID.' });
    }

    const [existing] = await query(
      'SELECT * FROM appointments WHERE id = ? AND user_id = ?',
      [aptId, req.user.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Appointment not found or access denied.' });
    }

    const prev = existing[0];
    const {
      status,
      appointment_date,
      appointmentDate,
      time_slot,
      timeSlot,
      doctor_name,
      doctorName,
      specialty,
      notes,
      reason_for_visit,
      reasonForVisit,
      reminder_enabled,
      reminderEnabled,
      reminder_frequency,
      reminderFrequency,
      caregiver_assisted,
      caregiverAssisted
    } = req.body;

    const validStatuses = ['Upcoming', 'Completed', 'Cancelled', 'Rescheduled'];
    let newStatus = prev.status;
    if (status && validStatuses.includes(status)) {
      newStatus = status;
    }

    const newDate = (appointment_date || appointmentDate || prev.appointment_date);
    const newSlot = (time_slot || timeSlot || prev.time_slot);
    const newDoctor = (doctor_name || doctorName || prev.doctor_name);
    const newSpecialty = specialty !== undefined ? specialty : prev.specialty;
    const newNotes = notes !== undefined ? notes : prev.notes;
    const newReason = (reason_for_visit || reasonForVisit || prev.reason_for_visit);

    let newReminder = prev.reminder_enabled;
    if (reminder_enabled !== undefined || reminderEnabled !== undefined) {
      newReminder = Boolean(reminder_enabled ?? reminderEnabled);
    }

    const validFrequencies = ['24 Hours Before', '2 Hours Before', 'Both'];
    let newFrequency = prev.reminder_frequency;
    if (validFrequencies.includes(reminder_frequency || reminderFrequency)) {
      newFrequency = (reminder_frequency || reminderFrequency);
    }

    let newCaregiver = prev.caregiver_assisted;
    if (caregiver_assisted !== undefined || caregiverAssisted !== undefined) {
      newCaregiver = Boolean(caregiver_assisted ?? caregiverAssisted);
    }

    await query(
      `UPDATE appointments SET
        status = ?,
        appointment_date = ?,
        time_slot = ?,
        doctor_name = ?,
        specialty = ?,
        notes = ?,
        reason_for_visit = ?,
        reminder_enabled = ?,
        reminder_frequency = ?,
        caregiver_assisted = ?
       WHERE id = ? AND user_id = ?`,
      [
        newStatus,
        newDate,
        newSlot,
        newDoctor,
        newSpecialty,
        newNotes,
        newReason,
        newReminder,
        newFrequency,
        newCaregiver,
        aptId,
        req.user.id
      ]
    );

    const sqlUpdated = `
      SELECT 
        a.*,
        fm.full_name AS member_name,
        fm.relationship,
        fm.is_elderly,
        h.name AS hospital_name,
        h.address AS hospital_address,
        h.locality AS hospital_locality,
        h.city AS hospital_city
      FROM appointments a
      JOIN family_members fm ON a.member_id = fm.id
      JOIN hospitals h ON a.hospital_id = h.id
      WHERE a.id = ?
    `;

    const [updatedRows] = await query(sqlUpdated, [aptId]);

    res.status(200).json({
      success: true,
      message: 'Appointment updated successfully.',
      data: formatAppointment(updatedRows[0])
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Cancel an appointment
 * @route   PATCH /api/appointments/:id/cancel
 * @access  Private
 */
async function cancelAppointment(req, res, next) {
  try {
    const aptId = parseInt(req.params.id, 10);
    if (isNaN(aptId)) {
      return res.status(400).json({ success: false, message: 'Invalid appointment ID.' });
    }

    const [existing] = await query(
      'SELECT id, status FROM appointments WHERE id = ? AND user_id = ?',
      [aptId, req.user.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Appointment not found or access denied.' });
    }

    await query(
      "UPDATE appointments SET status = 'Cancelled' WHERE id = ? AND user_id = ?",
      [aptId, req.user.id]
    );

    res.status(200).json({
      success: true,
      message: 'Appointment cancelled successfully.'
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Delete appointment record permanently
 * @route   DELETE /api/appointments/:id
 * @access  Private
 */
async function deleteAppointment(req, res, next) {
  try {
    const aptId = parseInt(req.params.id, 10);
    if (isNaN(aptId)) {
      return res.status(400).json({ success: false, message: 'Invalid appointment ID.' });
    }

    const [existing] = await query(
      'SELECT id FROM appointments WHERE id = ? AND user_id = ?',
      [aptId, req.user.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Appointment not found or access denied.' });
    }

    await query('DELETE FROM appointments WHERE id = ? AND user_id = ?', [aptId, req.user.id]);

    res.status(200).json({
      success: true,
      message: 'Appointment deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAppointments,
  getAppointmentById,
  createAppointment,
  updateAppointment,
  cancelAppointment,
  deleteAppointment
};
