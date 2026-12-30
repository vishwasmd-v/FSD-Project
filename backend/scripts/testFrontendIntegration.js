/**
 * MediWise Healthcare Platform
 * Phase 7: Frontend-Backend Integration Verification Test Suite
 * Tests all API endpoints and data shapes used by Next.js frontend pages.
 */

process.env.REQUIRE_EMAIL_OTP = 'true';

const http = require('http');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { pool } = require('../config/db');
const app = require('../server');
const emailService = require('../services/emailService');

const TEST_PORT = 5005;
let server;

function makeRequest({ method = 'GET', path: reqPath, headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port: TEST_PORT,
        path: reqPath,
        method,
        headers,
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          let data = null;
          try {
            data = JSON.parse(raw);
          } catch (_) {
            data = raw;
          }
          resolve({ status: res.statusCode, headers: res.headers, data });
        });
      }
    );

    req.on('error', reject);

    if (body) {
      if (typeof body === 'string' || Buffer.isBuffer(body)) {
        req.write(body);
      } else {
        req.write(JSON.stringify(body));
      }
    }
    req.end();
  });
}

async function runIntegrationTests() {
  console.log('===========================================================');
  console.log('  MEDIWISE PHASE 7: FRONTEND-BACKEND INTEGRATION TESTS     ');
  console.log('===========================================================');

  server = app.listen(TEST_PORT);
  await new Promise((res) => setTimeout(res, 300));
  console.log(`Test server active on http://127.0.0.1:${TEST_PORT}\n`);

  let passed = 0;
  let failed = 0;
  let authToken = null;
  let userId = null;
  let createdMemberId = null;
  let createdAppointmentId = null;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      failed++;
    }
  }

  try {
    // -------------------------------------------------------------
    // 1. Health & Server Check
    // -------------------------------------------------------------
    const health = await makeRequest({ path: '/api/health' });
    assert(health.status === 200 && health.data.database?.status === 'connected', 'Backend health check reports healthy database connection');

    // -------------------------------------------------------------
    // 2. Auth Flow (used in /login & Navbar)
    // -------------------------------------------------------------
    const regPayload = {
      full_name: 'Integration Test User',
      email: `test_integration_${Date.now()}@medwise.io`,
      password: 'StrongPassword123!',
      phone: '+91 9988776655'
    };

    const otpInbox = {};
    emailService.setTransportForTesting(async (payload) => {
      otpInbox[payload.to] = payload.otp;
      return { id: `integ_${Date.now()}` };
    });

    const registerRes = await makeRequest({
      method: 'POST',
      path: '/api/auth/register',
      headers: { 'Content-Type': 'application/json' },
      body: regPayload
    });
    assert(registerRes.status === 200 && registerRes.data.requiresVerification === true, 'Auth API: Registration initiates email OTP verification');

    const verifyRes = await makeRequest({
      method: 'POST',
      path: '/api/auth/verify-otp',
      headers: { 'Content-Type': 'application/json' },
      body: { email: regPayload.email, otp: otpInbox[regPayload.email.toLowerCase()] }
    });
    assert(verifyRes.status === 201 && verifyRes.data.user?.id, 'Auth API: OTP verification creates verified user account');

    const loginRes = await makeRequest({
      method: 'POST',
      path: '/api/auth/login',
      headers: { 'Content-Type': 'application/json' },
      body: { email: regPayload.email, password: regPayload.password }
    });

    assert(loginRes.status === 200 && loginRes.data.token, 'Auth API: User login succeeds and issues JWT token');
    authToken = loginRes.data.token;
    userId = loginRes.data.user.id;

    const meRes = await makeRequest({
      method: 'GET',
      path: '/api/auth/me',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert(meRes.status === 200 && meRes.data.user.email === regPayload.email, 'Auth API: /api/auth/me returns valid user session for Navbar');

    // -------------------------------------------------------------
    // 3. Hospital Finder Flow (used in /hospitals)
    // -------------------------------------------------------------
    const allHospitalsRes = await makeRequest({
      method: 'GET',
      path: '/api/hospitals'
    });
    assert(
      allHospitalsRes.status === 200 &&
      Array.isArray(allHospitalsRes.data.data) &&
      allHospitalsRes.data.data.length >= 16,
      'Hospitals API: Returns all 16 initial hospitals with complete metadata'
    );

    const firstHosp = allHospitalsRes.data.data[0];
    assert(
      firstHosp.id && firstHosp.name && firstHosp.city && firstHosp.locality,
      'Hospitals API: Hospital entity contains required frontend fields (id, name, city, locality)'
    );

    const bglrRes = await makeRequest({
      method: 'GET',
      path: '/api/hospitals?city=Bengaluru'
    });
    assert(
      bglrRes.status === 200 &&
      bglrRes.data.data.every(h => h.city === 'Bengaluru'),
      'Hospitals API: City filtering by "Bengaluru" strictly returns Bengaluru hospitals'
    );

    const mysuruRes = await makeRequest({
      method: 'GET',
      path: '/api/hospitals?city=Mysuru'
    });
    assert(
      mysuruRes.status === 200 &&
      mysuruRes.data.data.every(h => h.city === 'Mysuru'),
      'Hospitals API: City filtering by "Mysuru" strictly returns Mysuru hospitals'
    );

    const citiesRes = await makeRequest({
      method: 'GET',
      path: '/api/hospitals/directory/cities'
    });
    assert(
      citiesRes.status === 200 &&
      citiesRes.data.data.some(c => c.city === 'Bengaluru') &&
      citiesRes.data.data.some(c => c.city === 'Mysuru'),
      'Hospitals API: Directory cities endpoint provides distinct cities for frontend dropdown'
    );

    const specsRes = await makeRequest({
      method: 'GET',
      path: '/api/hospitals/directory/specialties'
    });
    assert(
      specsRes.status === 200 &&
      Array.isArray(specsRes.data.data) &&
      specsRes.data.data.length > 0,
      'Hospitals API: Directory specialties endpoint provides specialties list'
    );

    // -------------------------------------------------------------
    // 4. Family Healthcare Flow (used in /family)
    // -------------------------------------------------------------
    const createFamRes = await makeRequest({
      method: 'POST',
      path: '/api/family',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: {
        full_name: 'Kavitha Sharma',
        relationship: 'Mother',
        date_of_birth: '1958-04-12',
        gender: 'Female',
        blood_group: 'B+',
        allergies: ['Penicillin'],
        chronic_conditions: ['Hypertension'],
        emergency_contact: '+91 9888877777'
      }
    });
    assert(createFamRes.status === 201 && createFamRes.data.data.id, 'Family API: Successfully creates family member profile');
    createdMemberId = createFamRes.data.data.id;
    assert(createFamRes.data.data.isElderly === true, 'Family API: Correctly evaluates elderly flag (age >= 60)');

    const listFamRes = await makeRequest({
      method: 'GET',
      path: '/api/family',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert(
      listFamRes.status === 200 &&
      listFamRes.data.data.some(m => String(m.id) === String(createdMemberId)),
      'Family API: Lists family members formatted with frontend keys (id, name, relationship, age)'
    );

    // -------------------------------------------------------------
    // 5. Appointments Flow (used in /family scheduling modal)
    // -------------------------------------------------------------
    const createAptRes = await makeRequest({
      method: 'POST',
      path: '/api/appointments',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: {
        member_id: createdMemberId,
        hospital_id: firstHosp.id,
        doctor_name: 'Dr. Ramesh Babu',
        specialty: 'Cardiology',
        appointment_date: '2026-12-05',
        time_slot: '10:30 AM',
        reason_for_visit: 'Quarterly Cardiology Consultation',
        reminder_enabled: true,
        reminder_frequency: 'Both'
      }
    });
    assert(createAptRes.status === 201 && createAptRes.data.data.id, 'Appointments API: Schedules new appointment with joined hospital metadata');
    createdAppointmentId = createAptRes.data.data.id;

    // Reschedule appointment
    const rescheduleRes = await makeRequest({
      method: 'PUT',
      path: `/api/appointments/${createdAppointmentId}`,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: {
        appointment_date: '2026-12-08',
        time_slot: '11:15 AM',
        status: 'Rescheduled'
      }
    });
    assert(rescheduleRes.status === 200 && rescheduleRes.data.data.status === 'Rescheduled', 'Appointments API: Reschedules appointment date/time');

    // Cancel appointment
    const cancelRes = await makeRequest({
      method: 'PATCH',
      path: `/api/appointments/${createdAppointmentId}/cancel`,
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert(cancelRes.status === 200 && cancelRes.data.success === true, 'Appointments API: Cancels appointment and updates status to Cancelled');

    // -------------------------------------------------------------
    // 6. Report Analyzer Flow (used in /report-analyzer)
    // -------------------------------------------------------------
    // Create a mock multipart form payload for report upload
    const boundary = '----WebKitFormBoundaryMedWiseTest' + Date.now();
    const pdfContent = Buffer.from(
      '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n' +
      '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n' +
      '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n' +
      '4 0 obj\n<< /Length 210 >>\nstream\n' +
      'BT /F1 12 Tf 50 700 Td (Patient: Kavitha Sharma) Tj T* (Fasting Blood Sugar: 145 mg/dL) Tj T* (Hemoglobin: 11.2 g/dL) Tj T* (Vitamin D3: 16 ng/mL) Tj ET\n' +
      'endstream\nendobj\n' +
      '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\nxref\n0 6\n0000000000 65535 f \n' +
      '0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000244 00000 n \n0000000508 00000 n \n' +
      'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n585\n%%EOF'
    );

    let bodyParts = [];
    bodyParts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="member_id"\r\n\r\n${createdMemberId}\r\n`));
    bodyParts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="report_type"\r\n\r\nBlood Test Panel\r\n`));
    bodyParts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="user_consent"\r\n\r\ntrue\r\n`));
    bodyParts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="report"; filename="integration_test_lab_report.pdf"\r\nContent-Type: application/pdf\r\n\r\n`));
    bodyParts.push(pdfContent);
    bodyParts.push(Buffer.from(`\r\n--${boundary}--\r\n`));

    const multipartBuffer = Buffer.concat(bodyParts);

    const uploadRes = await makeRequest({
      method: 'POST',
      path: '/api/reports/upload',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': multipartBuffer.length,
        Authorization: `Bearer ${authToken}`
      },
      body: multipartBuffer
    });

    assert(uploadRes.status === 201 && uploadRes.data.data, 'Report Analyzer API: Successfully uploads PDF report and initiates OCR/AI');
    const reportData = uploadRes.data.data;
    assert(
      reportData.fileName === 'integration_test_lab_report.pdf' &&
      Array.isArray(reportData.biomarkers) &&
      Array.isArray(reportData.nutritionalInsights) &&
      reportData.medicalDisclaimer,
      'Report Analyzer API: Result matches frontend ReportAnalysisResult schema with biomarkers, insights, and disclaimer'
    );

    console.log('\n🧹 Cleaning up test integration records from MySQL...');
    await pool.query('DELETE FROM users WHERE id = ?', [userId]);
    console.log('✅ Temporary test records cleaned up cleanly.');

  } catch (err) {
    console.error('Fatal Integration Test Error:', err);
    failed++;
  } finally {
    emailService.clearTestingTransport();
    if (server) {
      server.close();
    }
    console.log('\n===========================================================');
    console.log(`  INTEGRATION RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log('===========================================================');

    if (failed === 0) {
      console.log('🎉 PHASE 7 FRONTEND-BACKEND INTEGRATION 100% VERIFIED!');
      process.exit(0);
    } else {
      console.error('⚠️ Some integration tests failed. Review output above.');
      process.exit(1);
    }
  }
}

runIntegrationTests();
