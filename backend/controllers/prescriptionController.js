/**
 * MediWise Healthcare Platform
 * Prescription & Medication Management Controller
 * Module: Phase 5
 *
 * Responsibilities:
 * - Store, list, and update patient prescriptions and prescribed medications.
 * - Strict tenant isolation (users can only access prescriptions for their family).
 * - Full transactional consistency for prescription headers and medication line-items.
 * - Compatible with Next.js frontend state structure.
 */

const { query, pool } = require('../config/db');

/**
 * Formats a medication record to match frontend and database standards
 */
function formatMedication(med) {
  return {
    id: med.id,
    prescriptionId: med.prescription_id,
    prescription_id: med.prescription_id,
    name: med.medicine_name,
    medicine_name: med.medicine_name,
    dosage: med.dosage,
    frequency: med.frequency,
    timing: med.timing,
    duration: med.duration,
    instructions: med.instructions || ''
  };
}

/**
 * Normalizes prescription record with medications array
 */
function formatPrescription(row, medications = []) {
  const rxDate = row.prescription_date 
    ? (typeof row.prescription_date === 'string' ? row.prescription_date.substring(0, 10) : new Date(row.prescription_date).toISOString().substring(0, 10))
    : '';

  const followUp = row.follow_up_date 
    ? (typeof row.follow_up_date === 'string' ? row.follow_up_date.substring(0, 10) : new Date(row.follow_up_date).toISOString().substring(0, 10))
    : null;

  return {
    id: row.id,
    user_id: row.user_id,
    memberId: row.member_id,
    member_id: row.member_id,
    memberName: row.member_name,
    member_name: row.member_name,
    relationship: row.relationship,
    hospitalId: row.hospital_id,
    hospital_id: row.hospital_id,
    hospitalName: row.hospital_name || 'Medical Clinic',
    hospital_name: row.hospital_name || 'Medical Clinic',
    doctorName: row.doctor_name,
    doctor_name: row.doctor_name,
    date: rxDate,
    prescriptionDate: rxDate,
    prescription_date: rxDate,
    diagnosis: row.diagnosis,
    followUpDate: followUp,
    follow_up_date: followUp,
    notes: row.notes || '',
    medications: medications.map(formatMedication),
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

/**
 * @desc    Get all prescriptions for authenticated user (with optional member filter)
 * @route   GET /api/prescriptions
 * @access  Private
 */
async function getPrescriptions(req, res, next) {
  try {
    const { member_id, memberId } = req.query;
    const targetMember = member_id || memberId;

    let sql = `
      SELECT 
        p.*,
        fm.full_name AS member_name,
        fm.relationship,
        h.name AS hospital_name
      FROM prescriptions p
      JOIN family_members fm ON p.member_id = fm.id
      LEFT JOIN hospitals h ON p.hospital_id = h.id
      WHERE p.user_id = ?
    `;
    const params = [req.user.id];

    if (targetMember && targetMember !== 'all') {
      sql += ' AND p.member_id = ?';
      params.push(parseInt(targetMember, 10));
    }

    sql += ' ORDER BY p.prescription_date DESC, p.id DESC';

    const [rows] = await query(sql, params);

    if (rows.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        data: []
      });
    }

    // Fetch medications for all matched prescriptions
    const rxIds = rows.map(r => r.id);
    const placeholders = rxIds.map(() => '?').join(',');
    const [medRows] = await query(
      `SELECT * FROM prescription_medications WHERE prescription_id IN (${placeholders}) ORDER BY id ASC`,
      rxIds
    );

    const medMap = {};
    for (const m of medRows) {
      if (!medMap[m.prescription_id]) medMap[m.prescription_id] = [];
      medMap[m.prescription_id].push(m);
    }

    const formatted = rows.map(r => formatPrescription(r, medMap[r.id] || []));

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
 * @desc    Get single prescription by ID with medications
 * @route   GET /api/prescriptions/:id
 * @access  Private
 */
async function getPrescriptionById(req, res, next) {
  try {
    const rxId = parseInt(req.params.id, 10);
    if (isNaN(rxId)) {
      return res.status(400).json({ success: false, message: 'Invalid prescription ID.' });
    }

    const sql = `
      SELECT 
        p.*,
        fm.full_name AS member_name,
        fm.relationship,
        h.name AS hospital_name
      FROM prescriptions p
      JOIN family_members fm ON p.member_id = fm.id
      LEFT JOIN hospitals h ON p.hospital_id = h.id
      WHERE p.id = ? AND p.user_id = ?
    `;

    const [rows] = await query(sql, [rxId, req.user.id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Prescription record not found.' });
    }

    const [medRows] = await query(
      'SELECT * FROM prescription_medications WHERE prescription_id = ? ORDER BY id ASC',
      [rxId]
    );

    res.status(200).json({
      success: true,
      data: formatPrescription(rows[0], medRows)
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Add a new prescription with medications
 * @route   POST /api/prescriptions
 * @access  Private
 */
async function createPrescription(req, res, next) {
  let connection;
  try {
    const {
      member_id,
      memberId,
      hospital_id,
      hospitalId,
      doctor_name,
      doctorName,
      diagnosis,
      prescription_date,
      prescriptionDate,
      date,
      follow_up_date,
      followUpDate,
      notes,
      medications
    } = req.body;

    const targetMemberId = parseInt(member_id || memberId, 10);
    const targetHospitalId = hospital_id || hospitalId ? parseInt(hospital_id || hospitalId, 10) : null;
    const doctor = (doctor_name || doctorName || '').trim();
    const diag = (diagnosis || '').trim();
    const rxDate = (prescription_date || prescriptionDate || date || '').trim();
    const followDate = (follow_up_date || followUpDate || null);

    if (!targetMemberId || isNaN(targetMemberId)) {
      return res.status(400).json({ success: false, message: 'A valid family member ID is required.' });
    }

    if (!doctor) {
      return res.status(400).json({ success: false, message: 'Doctor name is required.' });
    }

    if (!diag) {
      return res.status(400).json({ success: false, message: 'Diagnosis is required.' });
    }

    if (!rxDate) {
      return res.status(400).json({ success: false, message: 'Prescription date is required.' });
    }

    // 1. Verify family member ownership
    const [memberRows] = await query(
      'SELECT id, full_name FROM family_members WHERE id = ? AND user_id = ?',
      [targetMemberId, req.user.id]
    );

    if (memberRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Family member profile not found or access denied.' });
    }

    // Use transaction for header and medications
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [insertResult] = await connection.query(
      `INSERT INTO prescriptions (
        user_id, member_id, hospital_id, doctor_name, diagnosis, 
        prescription_date, follow_up_date, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        targetMemberId,
        targetHospitalId,
        doctor,
        diag,
        rxDate,
        followDate,
        notes || null
      ]
    );

    const rxId = insertResult.insertId;
    const medsList = Array.isArray(medications) ? medications : [];

    const validTimings = ['Before Meals', 'After Meals', 'With Food', 'Bedtime'];

    for (const med of medsList) {
      const medName = (med.medicine_name || med.name || '').trim();
      if (!medName) continue;

      const dosage = (med.dosage || '1 tablet').trim();
      const frequency = (med.frequency || 'Once daily').trim();
      const timing = validTimings.includes(med.timing) ? med.timing : 'After Meals';
      const duration = (med.duration || '30 days').trim();
      const instructions = (med.instructions || null);

      await connection.query(
        `INSERT INTO prescription_medications (
          prescription_id, medicine_name, dosage, frequency, timing, duration, instructions
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [rxId, medName, dosage, frequency, timing, duration, instructions]
      );
    }

    await connection.commit();
    connection.release();
    connection = null;

    // Fetch newly created prescription
    const sqlCreated = `
      SELECT 
        p.*,
        fm.full_name AS member_name,
        fm.relationship,
        h.name AS hospital_name
      FROM prescriptions p
      JOIN family_members fm ON p.member_id = fm.id
      LEFT JOIN hospitals h ON p.hospital_id = h.id
      WHERE p.id = ? AND p.user_id = ?
    `;
    const [createdRows] = await query(sqlCreated, [rxId, req.user.id]);
    const [savedMeds] = await query('SELECT * FROM prescription_medications WHERE prescription_id = ?', [rxId]);

    res.status(201).json({
      success: true,
      message: 'Prescription recorded successfully.',
      data: formatPrescription(createdRows[0], savedMeds)
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
      connection.release();
    }
    next(error);
  }
}

/**
 * @desc    Update prescription record and medication line items
 * @route   PUT /api/prescriptions/:id
 * @access  Private
 */
async function updatePrescription(req, res, next) {
  let connection;
  try {
    const rxId = parseInt(req.params.id, 10);
    if (isNaN(rxId)) {
      return res.status(400).json({ success: false, message: 'Invalid prescription ID.' });
    }

    const [existing] = await query(
      'SELECT * FROM prescriptions WHERE id = ? AND user_id = ?',
      [rxId, req.user.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Prescription record not found or access denied.' });
    }

    const prev = existing[0];
    const {
      doctor_name,
      doctorName,
      diagnosis,
      prescription_date,
      prescriptionDate,
      date,
      follow_up_date,
      followUpDate,
      notes,
      medications
    } = req.body;

    const newDoctor = (doctor_name || doctorName || prev.doctor_name);
    const newDiag = (diagnosis || prev.diagnosis);
    const newDate = (prescription_date || prescriptionDate || date || prev.prescription_date);
    const newFollow = follow_up_date !== undefined ? follow_up_date : (followUpDate !== undefined ? followUpDate : prev.follow_up_date);
    const newNotes = notes !== undefined ? notes : prev.notes;

    connection = await pool.getConnection();
    await connection.beginTransaction();

    await connection.query(
      `UPDATE prescriptions SET
        doctor_name = ?,
        diagnosis = ?,
        prescription_date = ?,
        follow_up_date = ?,
        notes = ?
       WHERE id = ? AND user_id = ?`,
      [newDoctor, newDiag, newDate, newFollow, newNotes, rxId, req.user.id]
    );

    // If medications array is provided, replace medications
    if (medications && Array.isArray(medications)) {
      await connection.query('DELETE FROM prescription_medications WHERE prescription_id = ?', [rxId]);

      const validTimings = ['Before Meals', 'After Meals', 'With Food', 'Bedtime'];
      for (const med of medications) {
        const medName = (med.medicine_name || med.name || '').trim();
        if (!medName) continue;

        const dosage = (med.dosage || '1 tablet').trim();
        const frequency = (med.frequency || 'Once daily').trim();
        const timing = validTimings.includes(med.timing) ? med.timing : 'After Meals';
        const duration = (med.duration || '30 days').trim();
        const instructions = (med.instructions || null);

        await connection.query(
          `INSERT INTO prescription_medications (
            prescription_id, medicine_name, dosage, frequency, timing, duration, instructions
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [rxId, medName, dosage, frequency, timing, duration, instructions]
        );
      }
    }

    await connection.commit();
    connection.release();
    connection = null;

    const sqlUpdated = `
      SELECT 
        p.*,
        fm.full_name AS member_name,
        fm.relationship,
        h.name AS hospital_name
      FROM prescriptions p
      JOIN family_members fm ON p.member_id = fm.id
      LEFT JOIN hospitals h ON p.hospital_id = h.id
      WHERE p.id = ? AND p.user_id = ?
    `;
    const [updatedRows] = await query(sqlUpdated, [rxId, req.user.id]);
    const [savedMeds] = await query('SELECT * FROM prescription_medications WHERE prescription_id = ?', [rxId]);

    res.status(200).json({
      success: true,
      message: 'Prescription updated successfully.',
      data: formatPrescription(updatedRows[0], savedMeds)
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
      connection.release();
    }
    next(error);
  }
}

/**
 * @desc    Delete prescription record permanently
 * @route   DELETE /api/prescriptions/:id
 * @access  Private
 */
async function deletePrescription(req, res, next) {
  try {
    const rxId = parseInt(req.params.id, 10);
    if (isNaN(rxId)) {
      return res.status(400).json({ success: false, message: 'Invalid prescription ID.' });
    }

    const [existing] = await query(
      'SELECT id FROM prescriptions WHERE id = ? AND user_id = ?',
      [rxId, req.user.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Prescription record not found or access denied.' });
    }

    await query('DELETE FROM prescriptions WHERE id = ? AND user_id = ?', [rxId, req.user.id]);

    res.status(200).json({
      success: true,
      message: 'Prescription record deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getPrescriptions,
  getPrescriptionById,
  createPrescription,
  updatePrescription,
  deletePrescription
};
