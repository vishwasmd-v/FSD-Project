/**
 * MediWise Healthcare Platform
 * Family Healthcare Management Controller
 * Module: Phase 5
 *
 * Responsibilities:
 * - CRUD operations for user-owned family member profiles.
 * - Strict tenant/ownership isolation (users can only access their own family members).
 * - Automatic senior citizen / elderly flag resolution.
 * - Chronic conditions and allergies normalization.
 */

const { query, isPostgres } = require('../config/db');
const storageService = require('../services/storageService');

/**
 * Helper to compute age from Date of Birth string (YYYY-MM-DD)
 */
function calculateAge(dobString) {
  if (!dobString) return null;
  const dob = new Date(dobString);
  if (isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}

/**
 * Assigns color badge class for frontend UI styling
 */
function getAvatarColor(relationship, gender) {
  const rel = (relationship || '').toLowerCase();
  if (rel.includes('father') || rel.includes('grandfather')) {
    return 'bg-amber-100 text-amber-800 border-amber-300';
  }
  if (rel.includes('mother') || rel.includes('grandmother')) {
    return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  }
  if (rel.includes('spouse') || rel.includes('wife') || rel.includes('husband')) {
    return 'bg-purple-100 text-purple-800 border-purple-300';
  }
  if (rel.includes('child') || rel.includes('son') || rel.includes('daughter')) {
    return 'bg-rose-100 text-rose-800 border-rose-300';
  }
  return 'bg-blue-100 text-blue-800 border-blue-300';
}

/**
 * Normalizes member record to provide both camelCase and snake_case fields
 */
function formatMember(member) {
  const chronicList = member.chronic_conditions
    ? (Array.isArray(member.chronic_conditions) 
        ? member.chronic_conditions 
        : member.chronic_conditions.split(',').map(s => s.trim()).filter(Boolean))
    : [];

  const allergiesList = member.allergies
    ? (Array.isArray(member.allergies)
        ? member.allergies
        : member.allergies.split(',').map(s => s.trim()).filter(Boolean))
    : [];

  const calculatedAge = calculateAge(member.date_of_birth);
  const isElderly = Boolean(member.is_elderly || (calculatedAge !== null && calculatedAge >= 60));

  return {
    id: member.id,
    user_id: member.user_id,
    name: member.full_name,
    full_name: member.full_name,
    relationship: member.relationship,
    date_of_birth: member.date_of_birth ? String(member.date_of_birth).substring(0, 10) : null,
    age: calculatedAge !== null ? calculatedAge : (member.age || 0),
    gender: member.gender,
    bloodGroup: member.blood_group || '',
    blood_group: member.blood_group || '',
    chronicConditions: chronicList,
    chronic_conditions: member.chronic_conditions || '',
    allergies: allergiesList,
    emergencyContact: member.emergency_contact || '',
    emergency_contact: member.emergency_contact || '',
    isElderly: isElderly,
    is_elderly: isElderly,
    avatarColor: getAvatarColor(member.relationship, member.gender),
    created_at: member.created_at,
    updated_at: member.updated_at
  };
}

/**
 * @desc    Get all family members for authenticated user
 * @route   GET /api/family
 * @access  Private
 */
async function getFamilyMembers(req, res, next) {
  try {
    const [rows] = await query(
      'SELECT * FROM family_members WHERE user_id = ? ORDER BY is_elderly DESC, full_name ASC',
      [req.user.id]
    );

    const formatted = rows.map(formatMember);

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
 * @desc    Get single family member by ID
 * @route   GET /api/family/:id
 * @access  Private
 */
async function getFamilyMemberById(req, res, next) {
  try {
    const memberId = parseInt(req.params.id, 10);
    if (isNaN(memberId)) {
      return res.status(400).json({ success: false, message: 'Invalid family member ID.' });
    }

    const [rows] = await query(
      'SELECT * FROM family_members WHERE id = ? AND user_id = ?',
      [memberId, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Family member profile not found.' });
    }

    res.status(200).json({
      success: true,
      data: formatMember(rows[0])
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Add a new family member profile
 * @route   POST /api/family
 * @access  Private
 */
async function createFamilyMember(req, res, next) {
  try {
    const {
      full_name,
      name,
      relationship,
      date_of_birth,
      gender,
      blood_group,
      bloodGroup,
      chronic_conditions,
      chronicConditions,
      allergies,
      emergency_contact,
      emergencyContact,
      is_elderly,
      isElderly
    } = req.body;

    const memberName = (full_name || name || '').trim();
    const rel = (relationship || '').trim();
    const gen = (gender || '').trim();

    if (!memberName) {
      return res.status(400).json({ success: false, message: 'Full name is required.' });
    }

    if (!rel) {
      return res.status(400).json({ success: false, message: 'Relationship is required.' });
    }

    const validGenders = ['Male', 'Female', 'Other'];
    if (!gen || !validGenders.includes(gen)) {
      return res.status(400).json({ success: false, message: 'Gender must be Male, Female, or Other.' });
    }

    // Normalize chronic conditions and allergies into strings for MySQL storage
    const chronicStr = Array.isArray(chronic_conditions || chronicConditions)
      ? (chronic_conditions || chronicConditions).join(', ')
      : (chronic_conditions || chronicConditions || null);

    const allergiesStr = Array.isArray(allergies)
      ? allergies.join(', ')
      : (allergies || null);

    const contactStr = (emergency_contact || emergencyContact || null);
    const bgStr = (blood_group || bloodGroup || null);

    // Compute elderly flag
    const calcAge = calculateAge(date_of_birth);
    const elderlyFlag = (is_elderly !== undefined || isElderly !== undefined)
      ? Boolean(is_elderly ?? isElderly)
      : (calcAge !== null ? calcAge >= 60 : false);

    const [result] = await query(
      `INSERT INTO family_members (
        user_id, full_name, relationship, date_of_birth, gender, 
        blood_group, chronic_conditions, allergies, emergency_contact, is_elderly
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        memberName,
        rel,
        date_of_birth || null,
        gen,
        bgStr,
        chronicStr,
        allergiesStr,
        contactStr,
        elderlyFlag
      ]
    );

    const [createdRows] = await query(
      'SELECT * FROM family_members WHERE id = ? AND user_id = ?',
      [result.insertId, req.user.id]
    );

    res.status(201).json({
      success: true,
      message: 'Family member profile created successfully.',
      data: formatMember(createdRows[0])
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Update family member profile
 * @route   PUT /api/family/:id
 * @access  Private
 */
async function updateFamilyMember(req, res, next) {
  try {
    const memberId = parseInt(req.params.id, 10);
    if (isNaN(memberId)) {
      return res.status(400).json({ success: false, message: 'Invalid family member ID.' });
    }

    const [existing] = await query(
      'SELECT * FROM family_members WHERE id = ? AND user_id = ?',
      [memberId, req.user.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Family member profile not found.' });
    }

    const prev = existing[0];
    const {
      full_name,
      name,
      relationship,
      date_of_birth,
      gender,
      blood_group,
      bloodGroup,
      chronic_conditions,
      chronicConditions,
      allergies,
      emergency_contact,
      emergencyContact,
      is_elderly,
      isElderly
    } = req.body;

    const updatedName = (full_name || name || prev.full_name).trim();
    const updatedRel = (relationship || prev.relationship).trim();
    const updatedGen = (gender || prev.gender).trim();
    const updatedDob = date_of_birth !== undefined ? date_of_birth : prev.date_of_birth;

    const chronicRaw = chronic_conditions !== undefined ? chronic_conditions : (chronicConditions !== undefined ? chronicConditions : prev.chronic_conditions);
    const updatedChronic = Array.isArray(chronicRaw) ? chronicRaw.join(', ') : chronicRaw;

    const allergiesRaw = allergies !== undefined ? allergies : prev.allergies;
    const updatedAllergies = Array.isArray(allergiesRaw) ? allergiesRaw.join(', ') : allergiesRaw;

    const updatedContact = emergency_contact !== undefined ? emergency_contact : (emergencyContact !== undefined ? emergencyContact : prev.emergency_contact);
    const updatedBg = blood_group !== undefined ? blood_group : (bloodGroup !== undefined ? bloodGroup : prev.blood_group);

    const calcAge = calculateAge(updatedDob);
    let updatedElderly = prev.is_elderly;
    if (is_elderly !== undefined || isElderly !== undefined) {
      updatedElderly = Boolean(is_elderly ?? isElderly);
    } else if (calcAge !== null) {
      updatedElderly = calcAge >= 60;
    }

    await query(
      `UPDATE family_members SET
        full_name = ?,
        relationship = ?,
        date_of_birth = ?,
        gender = ?,
        blood_group = ?,
        chronic_conditions = ?,
        allergies = ?,
        emergency_contact = ?,
        is_elderly = ?
       WHERE id = ? AND user_id = ?`,
      [
        updatedName,
        updatedRel,
        updatedDob || null,
        updatedGen,
        updatedBg || null,
        updatedChronic || null,
        updatedAllergies || null,
        updatedContact || null,
        updatedElderly,
        memberId,
        req.user.id
      ]
    );

    const [updatedRows] = await query('SELECT * FROM family_members WHERE id = ? AND user_id = ?', [memberId, req.user.id]);

    res.status(200).json({
      success: true,
      message: 'Family member profile updated successfully.',
      data: formatMember(updatedRows[0])
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Delete family member profile
 * @route   DELETE /api/family/:id
 * @access  Private
 */
async function deleteFamilyMember(req, res, next) {
  try {
    const memberId = parseInt(req.params.id, 10);
    if (isNaN(memberId)) {
      return res.status(400).json({ success: false, message: 'Invalid family member ID.' });
    }

    const [existing] = await query(
      'SELECT id FROM family_members WHERE id = ? AND user_id = ?',
      [memberId, req.user.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Family member profile not found.' });
    }

    // Delete any private report files attached to this family member before cascade deletion
    const reportCols = isPostgres() ? 'file_path, storage_provider' : 'file_path';
    const [memberReports] = await query(
      `SELECT ${reportCols} FROM medical_reports WHERE member_id = ? AND user_id = ?`,
      [memberId, req.user.id]
    );
    for (const rep of memberReports) {
      await storageService.deletePrivateFile(rep.file_path, rep.storage_provider || null);
    }

    await query('DELETE FROM family_members WHERE id = ? AND user_id = ?', [memberId, req.user.id]);

    res.status(200).json({
      success: true,
      message: 'Family member profile deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getFamilyMembers,
  getFamilyMemberById,
  createFamilyMember,
  updateFamilyMember,
  deleteFamilyMember
};
