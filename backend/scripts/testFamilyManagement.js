/**
 * MediWise Healthcare Platform
 * Phase 5 Automated Family Healthcare Management Test Suite
 *
 * Verifies:
 * 1. Authentication enforcement (401 on unauthenticated access).
 * 2. Family profile CRUD, elderly flag calculation, allergy & condition normalization.
 * 3. Appointment scheduling, joined lookups, rescheduling, status updates, cancellation.
 * 4. Prescription creation with medications, batch updates, cascading deletion.
 * 5. Strict tenant / data isolation across independent users.
 */

const http = require('http');
const app = require('../server');
const { query } = require('../config/db');
const { generateToken } = require('../controllers/authController');

let server;
const TEST_PORT = 5003;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

// Helper to make HTTP requests
function makeRequest(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const payload = body ? JSON.stringify(body) : null;
    if (payload) {
      headers['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = http.request(url, { method, headers }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ status: res.statusCode, data: json, headers: res.headers });
        } catch (e) {
          resolve({ status: res.statusCode, raw: data, headers: res.headers });
        }
      });
    });

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function runFamilyTestSuite() {
  console.log('===========================================================');
  console.log('  MEDIWISE PHASE 5: FAMILY HEALTHCARE MANAGEMENT TESTS     ');
  console.log('===========================================================');

  let passedCount = 0;
  let failedCount = 0;

  function assert(condition, testName, details = '') {
    if (condition) {
      console.log(`  ✅ PASS: ${testName}`);
      passedCount++;
    } else {
      console.error(`  ❌ FAIL: ${testName} - ${details}`);
      failedCount++;
    }
  }

  // Start test server on dedicated port 5003
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, resolve);
  });
  console.log(`Test server running on ${BASE_URL}\n`);

  let userAId, userBId;
  let tokenA, tokenB;
  let fatherMemberId, childMemberId;
  let createdAppointmentId;
  let createdPrescriptionId;

  try {
    // -------------------------------------------------------------
    // Setup: Create Two Isolated Users in MySQL
    // -------------------------------------------------------------
    const [uA] = await query(
      `INSERT INTO users (full_name, email, email_verified, password_hash, role) 
       VALUES ('User Alpha', 'user_alpha@medwise.local', TRUE, '$2b$12$DummyHashAlphaPlaceholder1234567890', 'citizen')`
    );
    userAId = uA.insertId;
    tokenA = generateToken({ id: userAId, email: 'user_alpha@medwise.local', role: 'citizen' });

    const [uB] = await query(
      `INSERT INTO users (full_name, email, email_verified, password_hash, role) 
       VALUES ('User Beta', 'user_beta@medwise.local', TRUE, '$2b$12$DummyHashBetaPlaceholder1234567890', 'citizen')`
    );
    userBId = uB.insertId;
    tokenB = generateToken({ id: userBId, email: 'user_beta@medwise.local', role: 'citizen' });

    // -------------------------------------------------------------
    // Test 1: Security - Authentication Enforcement
    // -------------------------------------------------------------
    const unauthFam = await makeRequest('GET', '/api/family');
    const unauthApt = await makeRequest('GET', '/api/appointments');
    const unauthRx = await makeRequest('GET', '/api/prescriptions');

    assert(
      unauthFam.status === 401 && unauthApt.status === 401 && unauthRx.status === 401,
      'Security: Family, appointment, and prescription routes reject unauthenticated requests with 401'
    );

    // -------------------------------------------------------------
    // Test 2: Input Validation - Create Family Member Rejects Missing Fields
    // -------------------------------------------------------------
    const badFam = await makeRequest('POST', '/api/family', { full_name: '' }, tokenA);
    const badGender = await makeRequest('POST', '/api/family', {
      full_name: 'Test Name',
      relationship: 'Sibling',
      gender: 'InvalidGender'
    }, tokenA);

    assert(
      badFam.status === 400 && badGender.status === 400,
      'Rejects invalid family member creation (missing name or invalid gender)'
    );

    // -------------------------------------------------------------
    // Test 3: Create Senior Citizen Profile (Elderly Auto-Calculation)
    // -------------------------------------------------------------
    const fatherRes = await makeRequest('POST', '/api/family', {
      full_name: 'Suresh Sharma',
      relationship: 'Father',
      date_of_birth: '1952-05-15', // Over 70 years old
      gender: 'Male',
      blood_group: 'B+',
      chronic_conditions: ['Hypertension', 'Type 2 Diabetes'],
      allergies: ['Penicillin'],
      emergency_contact: '+91 98765 43210'
    }, tokenA);

    assert(
      fatherRes.status === 201 && 
      fatherRes.data.success && 
      fatherRes.data.data.isElderly === true &&
      fatherRes.data.data.age >= 70 &&
      Array.isArray(fatherRes.data.data.chronicConditions) &&
      fatherRes.data.data.chronicConditions.includes('Hypertension'),
      'Creates senior family member profile with automatic elderly detection (age >= 60)',
      `Status: ${fatherRes.status}, isElderly: ${fatherRes.data?.data?.isElderly}, age: ${fatherRes.data?.data?.age}`
    );

    fatherMemberId = fatherRes.data.data.id;

    // -------------------------------------------------------------
    // Test 4: Create Child Profile (Non-Elderly)
    // -------------------------------------------------------------
    const childRes = await makeRequest('POST', '/api/family', {
      full_name: 'Ananya Sharma',
      relationship: 'Child',
      date_of_birth: '2018-08-20',
      gender: 'Female',
      blood_group: 'O+',
      chronic_conditions: [],
      allergies: ['Peanuts (Mild)'],
      emergency_contact: '+91 98765 43210'
    }, tokenA);

    assert(
      childRes.status === 201 &&
      childRes.data.data.isElderly === false &&
      childRes.data.data.age < 18,
      'Creates child profile with accurate age and isElderly = false',
      `Age: ${childRes.data?.data?.age}, isElderly: ${childRes.data?.data?.isElderly}`
    );

    childMemberId = childRes.data.data.id;

    // -------------------------------------------------------------
    // Test 5: List Family Members for User A
    // -------------------------------------------------------------
    const listFamA = await makeRequest('GET', '/api/family', null, tokenA);
    assert(
      listFamA.status === 200 && listFamA.data.count === 2,
      'Lists all family members belonging to authenticated user',
      `Count: ${listFamA.data?.count}`
    );

    // -------------------------------------------------------------
    // Test 6: Tenant Isolation - User B Cannot Access User A\'s Family
    // -------------------------------------------------------------
    const bAccessA = await makeRequest('GET', `/api/family/${fatherMemberId}`, null, tokenB);
    const bUpdateA = await makeRequest('PUT', `/api/family/${fatherMemberId}`, { full_name: 'Hacked Name' }, tokenB);
    const bDeleteA = await makeRequest('DELETE', `/api/family/${fatherMemberId}`, null, tokenB);

    assert(
      bAccessA.status === 404 && bUpdateA.status === 404 && bDeleteA.status === 404,
      'Strict Tenant Isolation: Another user cannot view, update, or delete family profiles',
      `Access: ${bAccessA.status}, Update: ${bUpdateA.status}, Delete: ${bDeleteA.status}`
    );

    // -------------------------------------------------------------
    // Test 7: Update Family Member Profile
    // -------------------------------------------------------------
    const updateFam = await makeRequest('PUT', `/api/family/${fatherMemberId}`, {
      blood_group: 'B+ (Positive)',
      emergency_contact: '+91 99999 88888'
    }, tokenA);

    assert(
      updateFam.status === 200 && 
      updateFam.data.data.bloodGroup === 'B+ (Positive)' &&
      updateFam.data.data.emergencyContact === '+91 99999 88888',
      'Updates family profile fields and returns normalized object'
    );

    // -------------------------------------------------------------
    // Test 8: Schedule Appointment (Joined Details & Validation)
    // -------------------------------------------------------------
    // Lookup valid hospital ID from DB (e.g. Apollo Hospitals)
    const [hospRows] = await query("SELECT id FROM hospitals WHERE name = 'Apollo Hospitals' LIMIT 1");
    const hospitalId = hospRows[0].id;

    const aptRes = await makeRequest('POST', '/api/appointments', {
      member_id: fatherMemberId,
      hospital_id: hospitalId,
      doctor_name: 'Dr. Arvind Kapoor',
      specialty: 'Cardiology',
      appointment_date: '2026-12-15',
      time_slot: '10:30 AM',
      reason_for_visit: 'Quarterly cardiac review and ECG checkup',
      reminder_enabled: true,
      reminder_frequency: 'Both',
      caregiver_assisted: true
    }, tokenA);

    assert(
      aptRes.status === 201 && 
      aptRes.data.success && 
      aptRes.data.data.memberName === 'Suresh Sharma' &&
      aptRes.data.data.hospitalName === 'Apollo Hospitals' &&
      aptRes.data.data.status === 'Upcoming' &&
      aptRes.data.data.caregiverAssisted === true,
      'Schedules appointment with joined member and hospital metadata',
      `Status: ${aptRes.status}, memberName: ${aptRes.data?.data?.memberName}`
    );

    createdAppointmentId = aptRes.data.data.id;

    // -------------------------------------------------------------
    // Test 9: Appointment Validation - Rejects Invalid Hospital or Member
    // -------------------------------------------------------------
    const badAptHospital = await makeRequest('POST', '/api/appointments', {
      member_id: fatherMemberId,
      hospital_id: 999999, // Non-existent hospital
      doctor_name: 'Dr. Test',
      specialty: 'General',
      appointment_date: '2026-12-20',
      time_slot: '11:00 AM'
    }, tokenA);

    const badAptMember = await makeRequest('POST', '/api/appointments', {
      member_id: fatherMemberId, // Belongs to User A, but attempted by User B
      hospital_id: hospitalId,
      doctor_name: 'Dr. Test',
      specialty: 'General',
      appointment_date: '2026-12-20',
      time_slot: '11:00 AM'
    }, tokenB);

    assert(
      badAptHospital.status === 404 && badAptMember.status === 404,
      'Rejects appointment creation for invalid hospital ID or unauthorized family member'
    );

    // -------------------------------------------------------------
    // Test 10: Filter Appointments by Member and Status
    // -------------------------------------------------------------
    const aptByMember = await makeRequest('GET', `/api/appointments?member_id=${fatherMemberId}`, null, tokenA);
    const aptByStatus = await makeRequest('GET', '/api/appointments?status=Upcoming', null, tokenA);

    assert(
      aptByMember.status === 200 && aptByMember.data.count === 1 &&
      aptByStatus.status === 200 && aptByStatus.data.count === 1,
      'Filters appointments accurately by member_id and status'
    );

    // -------------------------------------------------------------
    // Test 11: Reschedule Appointment & Update Status
    // -------------------------------------------------------------
    const rescheduleRes = await makeRequest('PUT', `/api/appointments/${createdAppointmentId}`, {
      status: 'Rescheduled',
      appointment_date: '2026-12-18',
      time_slot: '02:30 PM',
      notes: 'Rescheduled due to doctor clinic timing shift'
    }, tokenA);

    assert(
      rescheduleRes.status === 200 &&
      rescheduleRes.data.data.status === 'Rescheduled' &&
      rescheduleRes.data.data.appointmentDate === '2026-12-18' &&
      rescheduleRes.data.data.timeSlot === '02:30 PM',
      'Reschedules appointment date/time and updates status in MySQL'
    );

    // -------------------------------------------------------------
    // Test 12: Cancel Appointment Endpoint
    // -------------------------------------------------------------
    const cancelRes = await makeRequest('PATCH', `/api/appointments/${createdAppointmentId}/cancel`, {}, tokenA);
    const verifyCancel = await makeRequest('GET', `/api/appointments/${createdAppointmentId}`, null, tokenA);

    assert(
      cancelRes.status === 200 && verifyCancel.data.data.status === 'Cancelled',
      'Cancels appointment via PATCH endpoint and verifies status persists as Cancelled'
    );

    // -------------------------------------------------------------
    // Test 13: Tenant Isolation - User B Cannot Access User A\'s Appointment
    // -------------------------------------------------------------
    const bAptAccess = await makeRequest('GET', `/api/appointments/${createdAppointmentId}`, null, tokenB);
    const bAptCancel = await makeRequest('PATCH', `/api/appointments/${createdAppointmentId}/cancel`, {}, tokenB);

    assert(
      bAptAccess.status === 404 && bAptCancel.status === 404,
      'Strict Tenant Isolation: User B cannot access or cancel User A appointments'
    );

    // -------------------------------------------------------------
    // Test 14: Create Prescription with Medications (Line Items)
    // -------------------------------------------------------------
    const rxRes = await makeRequest('POST', '/api/prescriptions', {
      member_id: fatherMemberId,
      hospital_id: hospitalId,
      doctor_name: 'Dr. Arvind Kapoor',
      diagnosis: 'Essential Hypertension & Cardiac Maintenance',
      prescription_date: '2026-11-20',
      follow_up_date: '2026-12-20',
      notes: 'Maintain low sodium diet (<2g/day). 30 mins brisk walking daily.',
      medications: [
        {
          name: 'Telmisartan 40mg',
          dosage: '1 tablet daily',
          frequency: 'Once a day (Morning)',
          timing: 'Before Meals',
          duration: '90 days',
          instructions: 'Take with full glass of water'
        },
        {
          name: 'Metformin 500mg SR',
          dosage: '1 tablet daily',
          frequency: 'Once a day (Evening)',
          timing: 'After Meals',
          duration: '90 days',
          instructions: 'Take immediately after food'
        }
      ]
    }, tokenA);

    assert(
      rxRes.status === 201 && 
      rxRes.data.success && 
      rxRes.data.data.medications.length === 2 &&
      rxRes.data.data.medications[0].name === 'Telmisartan 40mg' &&
      rxRes.data.data.medications[1].timing === 'After Meals',
      'Creates prescription with multiple medication items under transactional consistency',
      `Status: ${rxRes.status}, Meds Count: ${rxRes.data?.data?.medications?.length}`
    );

    createdPrescriptionId = rxRes.data.data.id;

    // -------------------------------------------------------------
    // Test 15: List Prescriptions with Nested Medications
    // -------------------------------------------------------------
    const listRx = await makeRequest('GET', '/api/prescriptions', null, tokenA);
    assert(
      listRx.status === 200 && listRx.data.count === 1 &&
      listRx.data.data[0].medications.length === 2,
      'Lists prescriptions with associated medications properly mapped'
    );

    // -------------------------------------------------------------
    // Test 16: Update Prescription & Line Items
    // -------------------------------------------------------------
    const updateRx = await makeRequest('PUT', `/api/prescriptions/${createdPrescriptionId}`, {
      notes: 'Updated: Patient BP normalized. Continue existing regimen.',
      medications: [
        {
          name: 'Telmisartan 40mg',
          dosage: '1 tablet daily',
          frequency: 'Once a day (Morning)',
          timing: 'Before Meals',
          duration: '90 days'
        },
        {
          name: 'Metformin 500mg SR',
          dosage: '1 tablet daily',
          frequency: 'Once a day (Evening)',
          timing: 'After Meals',
          duration: '90 days'
        },
        {
          name: 'Rosuvastatin 10mg',
          dosage: '1 tablet daily',
          frequency: 'Once a day (Night)',
          timing: 'Bedtime',
          duration: '60 days'
        }
      ]
    }, tokenA);

    assert(
      updateRx.status === 200 && 
      updateRx.data.data.medications.length === 3 &&
      updateRx.data.data.notes.includes('Patient BP normalized'),
      'Updates prescription notes and adds 3rd medication item atomically'
    );

    // -------------------------------------------------------------
    // Test 17: Tenant Isolation - User B Cannot Access User A\'s Prescription
    // -------------------------------------------------------------
    const bRxAccess = await makeRequest('GET', `/api/prescriptions/${createdPrescriptionId}`, null, tokenB);
    const bRxDelete = await makeRequest('DELETE', `/api/prescriptions/${createdPrescriptionId}`, null, tokenB);

    assert(
      bRxAccess.status === 404 && bRxDelete.status === 404,
      'Strict Tenant Isolation: User B cannot access or delete User A prescriptions'
    );

    // -------------------------------------------------------------
    // Test 18: Cascading Deletion Verification
    // -------------------------------------------------------------
    // Delete father profile. This should cascade delete his appointment, prescription, and medications.
    const delFam = await makeRequest('DELETE', `/api/family/${fatherMemberId}`, null, tokenA);
    
    const [chkApt] = await query('SELECT COUNT(*) as c FROM appointments WHERE member_id = ?', [fatherMemberId]);
    const [chkRx] = await query('SELECT COUNT(*) as c FROM prescriptions WHERE member_id = ?', [fatherMemberId]);
    const [chkMed] = await query('SELECT COUNT(*) as c FROM prescription_medications WHERE prescription_id = ?', [createdPrescriptionId]);

    assert(
      delFam.status === 200 && 
      chkApt[0].c === 0 && 
      chkRx[0].c === 0 && 
      chkMed[0].c === 0,
      'Foreign Key Cascades: Deleting family member cleanly cascades to appointments, prescriptions, and medications'
    );

  } catch (error) {
    console.error('Fatal error during Phase 5 test execution:', error);
    failedCount++;
  } finally {
    // Cleanup temporary test users from MySQL (cascades all data)
    if (userAId || userBId) {
      await query('DELETE FROM users WHERE id IN (?, ?)', [userAId || 0, userBId || 0]);
      console.log('\n🧹 Cleaned up temporary test users and relational data from MySQL.');
    }

    if (server) {
      await new Promise(resolve => server.close(resolve));
    }
  }

  console.log('\n===========================================================');
  console.log(`  TEST RESULTS: ${passedCount} PASSED, ${failedCount} FAILED  `);
  console.log('===========================================================');

  if (failedCount === 0) {
    console.log('🎉 PHASE 5 IMPLEMENTATION & VERIFICATION SUCCESSFUL!\n');
    process.exit(0);
  } else {
    console.error('⚠️ SOME PHASE 5 TESTS FAILED. PLEASE REVIEW LOGS.\n');
    process.exit(1);
  }
}

runFamilyTestSuite();
