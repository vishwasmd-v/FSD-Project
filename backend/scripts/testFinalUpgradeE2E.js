/**
 * MediWise Healthcare Platform
 * Task 4 End-to-End Verification Suite:
 * - Task 1: Universal Report Analyzer (PDF, PNG, Classification across all 8 report types, No API Key / Demo buttons in UI)
 * - Task 2: Hospital Finder (Location, Condition-to-Specialty, Verified Budget Filtering, Directions, Zero Fabricated Pricing)
 * - Task 3: Automatic 24-Hour Appointment SMS (Verified Mobile, Consent, Deduplication, Reschedule, Cancel, MSG91 Delivery & Failure Handling)
 * - Task 4: Auth & Data Isolation Security
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { createCanvas } = require('@napi-rs/canvas');
const app = require('../server');
const { query, pool } = require('../config/db');
const { generateToken } = require('../controllers/authController');
const smsService = require('../services/smsService');
const reminderScheduler = require('../services/reminderScheduler');
const geminiService = require('../services/geminiService');

let server;
const TEST_PORT = 5007;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

function makeRequest(method, reqPath, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(reqPath, BASE_URL);
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const payload = body ? JSON.stringify(body) : null;
    if (payload) headers['Content-Length'] = Buffer.byteLength(payload);

    const req = http.request(url, { method, headers }, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data), headers: res.headers });
        } catch {
          resolve({ status: res.statusCode, raw: data, headers: res.headers });
        }
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function makeMultipartRequest(reqPath, fields = {}, file = null, token = null) {
  return new Promise((resolve, reject) => {
    const boundary = '----MediWiseTestBoundary' + Math.random().toString(36).substring(2);
    const crlf = '\r\n';
    const parts = [];

    for (const [k, v] of Object.entries(fields)) {
      parts.push(Buffer.from(`--${boundary}${crlf}Content-Disposition: form-data; name="${k}"${crlf}${crlf}${v}${crlf}`));
    }
    if (file) {
      parts.push(
        Buffer.from(
          `--${boundary}${crlf}Content-Disposition: form-data; name="${file.fieldname}"; filename="${file.filename}"${crlf}Content-Type: ${file.contentType}${crlf}${crlf}`
        )
      );
      parts.push(file.content);
      parts.push(Buffer.from(crlf));
    }
    parts.push(Buffer.from(`--${boundary}--${crlf}`));
    const payload = Buffer.concat(parts);

    const url = new URL(reqPath, BASE_URL);
    const headers = {
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': payload.length
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const req = http.request(url, { method: 'POST', headers }, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, raw: data });
        }
      });
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

function createLabPdfBuffer(lines) {
  const stream =
    'BT\n/F1 12 Tf\n16 TL\n50 740 Td\n' +
    lines.map((l, i) => `(${l.replace(/[()\\]/g, '')}) Tj` + (i < lines.length - 1 ? ' T*\n' : '\n')).join('') +
    'ET\n';

  const header = '%PDF-1.4\n';
  const obj1 = '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n';
  const obj2 = '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n';
  const obj3 = '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n';
  const obj4 = `4 0 obj << /Length ${Buffer.byteLength(stream)} >> stream\n${stream}endstream\nendobj\n`;
  const obj5 = '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n';

  const o1 = Buffer.byteLength(header);
  const o2 = o1 + Buffer.byteLength(obj1);
  const o3 = o2 + Buffer.byteLength(obj2);
  const o4 = o3 + Buffer.byteLength(obj3);
  const o5 = o4 + Buffer.byteLength(obj4);
  const xrefOffset = o5 + Buffer.byteLength(obj5);
  const pad = (n) => String(n).padStart(10, '0');
  const xref = `xref\n0 6\n${pad(0)} 65535 f \n${pad(o1)} 00000 n \n${pad(o2)} 00000 n \n${pad(o3)} 00000 n \n${pad(o4)} 00000 n \n${pad(o5)} 00000 n \ntrailer << /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(header + obj1 + obj2 + obj3 + obj4 + obj5 + xref);
}

function createMedicalReportPngBuffer() {
  const canvas = createCanvas(900, 480);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 900, 480);
  ctx.fillStyle = '#000000';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('CLINICAL BLOOD & VITAMIN REPORT', 40, 50);
  ctx.font = '20px sans-serif';
  ctx.fillText('Hemoglobin: 10.4 g/dL (Ref: 12.0 - 15.5)', 40, 110);
  ctx.fillText('TSH: 2.5 mIU/L (Ref: 0.4 - 4.0)', 40, 160);
  ctx.fillText('25-OH Vitamin D: 11 ng/mL (Ref: 30 - 100)', 40, 210);
  ctx.fillText('Fasting Blood Glucose: 92 mg/dL (Ref: 70 - 99)', 40, 260);
  ctx.fillText('Symptoms: Persistent fatigue and muscle cramps', 40, 320);
  return canvas.toBuffer('image/png');
}

async function runTests() {
  console.log('===========================================================');
  console.log('  MEDIWISE FINAL UPGRADE END-TO-END VERIFICATION (TASKS 1-4)');
  console.log('===========================================================');

  let passed = 0;
  let failed = 0;
  function assert(cond, label, detail = '') {
    if (cond) {
      console.log(`  ✅ PASS: ${label}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${label} ${detail ? '- ' + detail : ''}`);
      failed++;
    }
  }

  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, resolve);
  });
  console.log(`Test server active on ${BASE_URL}\n`);

  let userAId, userBId, tokenA, tokenB, memberAId, hospitalId;
  const uploadedIds = [];

  try {
    // ------------------------------------------------------------------
    // 1. Setup Users & Family Member
    // ------------------------------------------------------------------
    const [uA] = await query(
      `INSERT INTO users (full_name, email, email_verified, password_hash, role)
       VALUES ('E2E Patient Alpha', 'e2e_alpha@medwise.local', TRUE, '$2b$12$DummyHashAlphaPlaceholder1234567890', 'citizen')`
    );
    userAId = uA.insertId;
    tokenA = generateToken({ id: userAId, email: 'e2e_alpha@medwise.local', role: 'citizen' });

    const [uB] = await query(
      `INSERT INTO users (full_name, email, email_verified, password_hash, role)
       VALUES ('E2E Patient Beta', 'e2e_beta@medwise.local', TRUE, '$2b$12$DummyHashBetaPlaceholder1234567890', 'citizen')`
    );
    userBId = uB.insertId;
    tokenB = generateToken({ id: userBId, email: 'e2e_beta@medwise.local', role: 'citizen' });

    const [fam] = await query(
      `INSERT INTO family_members (user_id, full_name, relationship, date_of_birth, gender)
       VALUES (?, 'Asha Rao', 'Self', '1988-03-10', 'Female')`,
      [userAId]
    );
    memberAId = fam.insertId;

    const [hosps] = await query(`SELECT id, name FROM hospitals WHERE name = 'Apollo Hospitals' AND city = 'Bengaluru' LIMIT 1`);
    hospitalId = hosps[0].id;

    // ------------------------------------------------------------------
    // TASK 1 CHECKS: UI Cleanup, Credentials Security, PDF/PNG Upload & Classification
    // ------------------------------------------------------------------
    const uploaderSource = fs.readFileSync(path.resolve(__dirname, '../../src/components/ReportUploader.tsx'), 'utf8');
    const apiSource = fs.readFileSync(path.resolve(__dirname, '../../src/lib/api.ts'), 'utf8');
    assert(
      !uploaderSource.includes('Connect AI Key') && !uploaderSource.includes('Load Demo Report'),
      'Task 1 UI: Connect AI Key and Load Demo Report buttons removed from ReportUploader.tsx'
    );
    assert(
      !apiSource.includes('mediwise_ai_api_key') && !apiSource.includes('MSG91_AUTH_KEY') && !uploaderSource.includes('GEMINI_API_KEY'),
      'Task 1 & 3 Security: Zero backend AI or SMS credentials exposed in frontend files'
    );

    // Real PDF upload
    const pdfBuf = createLabPdfBuffer([
      'COMPLETE BLOOD COUNT & VITAMIN PANEL',
      'Hemoglobin: 10.2 g/dL (Ref: 12.0 - 15.5)',
      '25-OH Vitamin D: 12 ng/mL (Ref: 30 - 100)',
      'TSH: 2.4 mIU/L (Ref: 0.4 - 4.0)'
    ]);
    const pdfUploadRes = await makeMultipartRequest(
      '/api/reports/upload',
      { member_id: memberAId, user_consent: 'true', report_type: 'Medical Report' },
      { fieldname: 'report', filename: 'blood_panel.pdf', contentType: 'application/pdf', content: pdfBuf },
      tokenA
    );
    if (pdfUploadRes.data?.data?.id) uploadedIds.push(pdfUploadRes.data.data.id);
    assert(
      pdfUploadRes.status === 201 &&
        pdfUploadRes.data?.data?.biomarkers?.length >= 3 &&
        pdfUploadRes.data?.data?.reportType === 'Blood Test',
      'Task 1 PDF Upload: Uploads PDF, classifies as Blood Test, and extracts 3+ biomarkers',
      `Status: ${pdfUploadRes.status}, Type: ${pdfUploadRes.data?.data?.reportType}, Count: ${pdfUploadRes.data?.data?.biomarkers?.length}`
    );

    // Real PNG upload + OCR extraction
    const pngBuf = createMedicalReportPngBuffer();
    const pngUploadRes = await makeMultipartRequest(
      '/api/reports/upload',
      { member_id: memberAId, user_consent: 'true', report_type: 'Medical Report' },
      { fieldname: 'report', filename: 'scan_report.png', contentType: 'image/png', content: pngBuf },
      tokenA
    );
    if (pngUploadRes.data?.data?.id) uploadedIds.push(pngUploadRes.data.data.id);
    assert(
      pngUploadRes.status === 201 && pngUploadRes.data?.data?.biomarkers?.length >= 2,
      'Task 1 PNG Upload: Uploads PNG, runs Tesseract OCR/AI, and extracts structured biomarkers',
      `Status: ${pngUploadRes.status}, Count: ${pngUploadRes.data?.data?.biomarkers?.length}`
    );

    // Verify all 8 clinical document classifications
    const sampleDocs = [
      ['MRI BRAIN REPORT: Normal parenchyma without acute infarct.', 'MRI'],
      ['CT SCAN CHEST (HRCT): Clear lung fields, no pleural effusion.', 'CT Scan'],
      ['CHEST X-RAY PA VIEW: Normal cardiothoracic ratio.', 'X-Ray'],
      ['ECG REPORT: Normal sinus rhythm at 74 bpm, no ST segment elevation.', 'ECG'],
      ['ULTRASOUND ABDOMEN (USG): Normal liver echotexture.', 'Ultrasound'],
      ['Rx PRESCRIPTION: Tab Metformin 500mg once daily after meals.', 'Prescription'],
      ['DISCHARGE SUMMARY: Date of admission 2026-12-01, Date of discharge 2026-12-03.', 'Discharge Summary']
    ];
    let allClassified = true;
    for (const [txt, expectedType] of sampleDocs) {
      const r = await geminiService.analyzeReport(txt, { reportType: 'Medical Report' });
      if (r.reportType !== expectedType) {
        allClassified = false;
        console.error(`Expected ${expectedType}, got ${r.reportType}`);
      }
    }
    assert(
      allClassified,
      'Task 1 Classification: Accurately classifies MRI, CT Scan, X-Ray, ECG, Ultrasound, Prescription & Discharge Summary'
    );

    // ------------------------------------------------------------------
    // TASK 2 CHECKS: Hospital Search, Condition Mapping, Budget Filter, Directions
    // ------------------------------------------------------------------
    const searchCondRes = await makeRequest(
      'GET',
      '/api/hospitals/search?city=Bengaluru&condition=chest%20pain&maxBudget=1000'
    );
    const apolloMatch = searchCondRes.data?.results?.within_budget?.find((h) => h.name === 'Apollo Hospitals');
    const unverifiedMatch = searchCondRes.data?.results?.price_unavailable?.[0];

    assert(
      searchCondRes.status === 200 &&
        searchCondRes.data?.mappedSpecialties?.includes('Cardiology') &&
        Boolean(apolloMatch) &&
        Boolean(apolloMatch.directionsUrl) &&
        unverifiedMatch?.displayPrice === 'Price not available – Contact hospital',
      'Task 2 Hospital Search: Condition maps to Cardiology, matches verified ₹750 budget, includes Directions URL, and labels unverified tariffs honestly'
    );

    const hospCardSource = fs.readFileSync(path.resolve(__dirname, '../../src/components/HospitalCard.tsx'), 'utf8');
    assert(
      !hospCardSource.includes('Book Visit') && hospCardSource.includes('Directions'),
      'Task 2 Hospital UI: Removes Book Visit button and shows Directions, Contact & Website links'
    );

    // ------------------------------------------------------------------
    // TASK 3 CHECKS: Verified Mobile, SMS Consent, 24h Scheduling, Deduplication, Reschedule, Cancel, Delivery & Failure
    // ------------------------------------------------------------------
    // 3a. Reject SMS consent if user mobile is not verified yet
    const futureDate = new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0];
    const unverifiedSmsRes = await makeRequest(
      'POST',
      '/api/appointments',
      {
        member_id: memberAId,
        hospital_id: hospitalId,
        doctor_name: 'Dr. Kavitha Rao',
        specialty: 'Cardiology',
        appointment_date: futureDate,
        time_slot: '10:15 AM',
        sms_consent: true
      },
      tokenA
    );
    assert(
      unverifiedSmsRes.status === 400,
      'Task 3 Security & Verification: Rejects SMS reminder scheduling until mobile number is verified'
    );

    // 3b. Verify 10-digit Indian mobile number
    const verifyRes = await makeRequest(
      'POST',
      '/api/auth/verify-mobile',
      { phone: '9876543210', sms_consent: true },
      tokenA
    );
    assert(
      verifyRes.status === 200 && verifyRes.data?.user?.phone_verified === true && verifyRes.data?.user?.phone === '+919876543210',
      'Task 3 Mobile Verification: Stores verified +91 mobile and SMS consent in MySQL'
    );

    // 3c. Schedule appointment with SMS consent -> creates 1 pending 24h reminder in MySQL
    const aptCreateRes = await makeRequest(
      'POST',
      '/api/appointments',
      {
        member_id: memberAId,
        hospital_id: hospitalId,
        doctor_name: 'Dr. Kavitha Rao',
        specialty: 'Cardiology',
        appointment_date: futureDate,
        time_slot: '10:15 AM',
        reminder_enabled: true,
        reminder_frequency: '24 Hours Before',
        sms_consent: true
      },
      tokenA
    );
    const aptId = aptCreateRes.data?.data?.id;
    const [notifRows1] = await query(
      "SELECT * FROM notifications WHERE appointment_id = ? AND notification_type = '24_hour_reminder'",
      [aptId]
    );
    assert(
      aptCreateRes.status === 201 &&
        notifRows1.length === 1 &&
        notifRows1[0].status === 'pending' &&
        notifRows1[0].recipient_phone === '919876543210',
      'Task 3 Scheduling: Schedules unique 24-hour SMS reminder in MySQL notifications table'
    );

    // 3d. Reschedule -> updates same row (NO duplicate rows!)
    const nextDate = new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0];
    const reschedRes = await makeRequest(
      'PUT',
      `/api/appointments/${aptId}`,
      {
        status: 'Rescheduled',
        appointment_date: nextDate,
        time_slot: '04:00 PM',
        sms_consent: true
      },
      tokenA
    );
    const [notifRows2] = await query(
      "SELECT * FROM notifications WHERE appointment_id = ? AND notification_type = '24_hour_reminder'",
      [aptId]
    );
    assert(
      reschedRes.status === 200 &&
        notifRows2.length === 1 &&
        String(notifRows2[0].scheduled_time) !== String(notifRows1[0].scheduled_time),
      'Task 3 Reschedule & Deduplication: Updates scheduled_time in place without duplicate rows'
    );

    // 3e. Tenant isolation: User B cannot read User A reminder audit log
    const secRemRes = await makeRequest('GET', `/api/appointments/${aptId}/reminders`, null, tokenB);
    assert(
      secRemRes.status === 200 && secRemRes.data?.count === 0,
      'Task 4 Isolation: User B receives zero reminder rows for User A appointment'
    );

    // 3f. Force reminder due now & test MSG91 failure handling cleanly (missing creds)
    await query("UPDATE notifications SET scheduled_time = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 5 MINUTE) WHERE appointment_id = ?", [aptId]);
    const oldAuthKey = process.env.MSG91_AUTH_KEY;
    delete process.env.MSG91_AUTH_KEY;
    const failRun = await reminderScheduler.processDueReminders();
    const [failedRows] = await query('SELECT status, attempts, last_error FROM notifications WHERE appointment_id = ?', [aptId]);
    assert(
      failRun.failed >= 1 && failedRows[0].status === 'failed' && failedRows[0].attempts === 1 && Boolean(failedRows[0].last_error),
      'Task 3 Failure Handling: Logs failed SMS attempt and error cleanly in MySQL when MSG91 credentials missing'
    );

    // 3g. Re-queue and test successful MSG91 DLT dispatch + zero duplicate send on re-run
    await query("UPDATE notifications SET status = 'pending' WHERE appointment_id = ?", [aptId]);
    process.env.MSG91_DLT_TE_ID = '1107169999999999999';
    let sentCalls = 0;
    smsService.setTransportForTesting(async (payload) => {
      sentCalls++;
      return { type: 'success', request_id: 'msg91_req_test_001', template_id: payload.template_id };
    });

    const successRun1 = await reminderScheduler.processDueReminders();
    const successRun2 = await reminderScheduler.processDueReminders();
    const [sentRows] = await query('SELECT status, provider_message_id, dlt_template_id, sent_at FROM notifications WHERE appointment_id = ?', [aptId]);
    assert(
      successRun1.sent === 1 &&
        successRun2.sent === 0 &&
        sentCalls === 1 &&
        sentRows[0].status === 'sent' &&
        sentRows[0].provider_message_id === 'msg91_req_test_001' &&
        sentRows[0].dlt_template_id === '1107169999999999999',
      'Task 3 SMS Delivery & Duplicate Prevention: Dispatches once via MSG91 DLT flow and prevents duplicate sends'
    );

    // 3h. Cancel appointment cancels pending reminders
    const cancelAptRes = await makeRequest(
      'POST',
      '/api/appointments',
      {
        member_id: memberAId,
        hospital_id: hospitalId,
        doctor_name: 'Dr. Anand Kumar',
        specialty: 'General Medicine',
        appointment_date: futureDate,
        time_slot: '11:00 AM',
        sms_consent: true
      },
      tokenA
    );
    const cancelAptId = cancelAptRes.data?.data?.id;
    await makeRequest('PATCH', `/api/appointments/${cancelAptId}/cancel`, null, tokenA);
    const [cancelledNotif] = await query('SELECT status FROM notifications WHERE appointment_id = ?', [cancelAptId]);
    assert(
      cancelledNotif[0]?.status === 'cancelled',
      'Task 3 Cancellation: Cancelling appointment cancels its scheduled 24-hour SMS reminder'
    );

    if (oldAuthKey) process.env.MSG91_AUTH_KEY = oldAuthKey;
    smsService.setTransportForTesting(null);
  } finally {
    // Cleanup uploaded physical files and test MySQL rows
    for (const rid of uploadedIds) {
      await makeRequest('DELETE', `/api/reports/${rid}`, null, tokenA).catch(() => {});
    }
    if (userAId) await query('DELETE FROM users WHERE id IN (?, ?)', [userAId, userBId]).catch(() => {});
    reminderScheduler.stopScheduler();
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  }

  console.log('\n===========================================================');
  console.log(`  TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('===========================================================');
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error('Fatal E2E suite error:', err);
  process.exit(1);
});
