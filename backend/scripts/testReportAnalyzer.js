/**
 * MediWise Healthcare Platform
 * Phase 6 Automated Medical Report Upload, OCR & Gemini AI Analysis Test Suite
 *
 * Verifies:
 * 1. Authentication enforcement (401 on unauthenticated requests).
 * 2. Secure file upload via Multer (file size limit, allowed MIME types).
 * 3. Text extraction via OCR Service (PDF & image handling).
 * 4. Google Gemini GenAI / Clinical laboratory structured biomarker extraction.
 * 5. Nutritional deficiency detection and dietary advice.
 * 6. Mandatory medical disclaimers and questions for attending physician.
 * 7. Secure file download and tenant data isolation across users.
 * 8. Deletion and disk file cleanup.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const app = require('../server');
const { query } = require('../config/db');
const { generateToken } = require('../controllers/authController');

let server;
const TEST_PORT = 5004;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

// Helper to make JSON HTTP requests
function makeRequest(method, reqPath, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(reqPath, BASE_URL);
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
          resolve({ status: res.statusCode, data: JSON.parse(data), headers: res.headers });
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

// Helper to make multipart/form-data upload requests
function makeMultipartRequest(reqPath, fields = {}, file = null, token = null) {
  return new Promise((resolve, reject) => {
    const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
    const crlf = '\r\n';
    const bodyParts = [];

    // Append regular form fields
    for (const [key, val] of Object.entries(fields)) {
      bodyParts.push(Buffer.from(`--${boundary}${crlf}Content-Disposition: form-data; name="${key}"${crlf}${crlf}${val}${crlf}`));
    }

    // Append file if provided
    if (file) {
      bodyParts.push(Buffer.from(`--${boundary}${crlf}Content-Disposition: form-data; name="${file.fieldname}"; filename="${file.filename}"${crlf}Content-Type: ${file.contentType}${crlf}${crlf}`));
      bodyParts.push(file.content);
      bodyParts.push(Buffer.from(crlf));
    }

    bodyParts.push(Buffer.from(`--${boundary}--${crlf}`));
    const payload = Buffer.concat(bodyParts);

    const url = new URL(reqPath, BASE_URL);
    const headers = {
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': payload.length
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(url, { method: 'POST', headers }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data), headers: res.headers });
        } catch (e) {
          resolve({ status: res.statusCode, raw: data, headers: res.headers });
        }
      });
    });

    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

// Helper to generate a valid PDF containing custom medical lab lines
function generateSampleLabPdf(patientName, age, customLines = null) {
  const lines = customLines || [
    `PATIENT: ${patientName} | AGE: ${age}`,
    'Fasting Blood Sugar: 145 mg/dL (Ref: 70 - 99)',
    'Hemoglobin: 10.2 g/dL (Ref: 12.0 - 15.5)',
    '25-Hydroxy Vitamin D3: 11.8 ng/mL (Ref: 30.0 - 100.0)',
    'Total Cholesterol: 245 mg/dL (Ref: 125 - 200)'
  ];
  const stream = 'BT\n/F1 12 Tf\n15 TL\n72 712 Td\n' + lines.map((l, i) => '(' + l + ') Tj' + (i < lines.length - 1 ? ' T*\n' : '\n')).join('') + 'ET\n';
  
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

async function runReportTestSuite() {
  console.log('===========================================================');
  console.log('  MEDIWISE PHASE 6: REPORT OCR & GEMINI AI ANALYSIS TESTS  ');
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

  // Start test server on dedicated port 5004
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, resolve);
  });
  console.log(`Test server running on ${BASE_URL}\n`);

  let userAId, userBId;
  let tokenA, tokenB;
  let familyMemberAId;
  let uploadedReportId;
  let storedFilePath;

  try {
    // -------------------------------------------------------------
    // Setup: Create Two Isolated Users and a Family Member
    // -------------------------------------------------------------
    const [uA] = await query(
      `INSERT INTO users (full_name, email, email_verified, password_hash, role) 
       VALUES ('Report Tester Alpha', 'report_alpha@medwise.local', TRUE, '$2b$12$DummyHashAlphaPlaceholder1234567890', 'citizen')`
    );
    userAId = uA.insertId;
    tokenA = generateToken({ id: userAId, email: 'report_alpha@medwise.local', role: 'citizen' });

    const [uB] = await query(
      `INSERT INTO users (full_name, email, email_verified, password_hash, role) 
       VALUES ('Report Tester Beta', 'report_beta@medwise.local', TRUE, '$2b$12$DummyHashBetaPlaceholder1234567890', 'citizen')`
    );
    userBId = uB.insertId;
    tokenB = generateToken({ id: userBId, email: 'report_beta@medwise.local', role: 'citizen' });

    const [famA] = await query(
      `INSERT INTO family_members (user_id, full_name, relationship, date_of_birth, gender)
       VALUES (?, 'Ramesh Sharma', 'Father', '1952-05-15', 'Male')`,
      [userAId]
    );
    familyMemberAId = famA.insertId;

    // -------------------------------------------------------------
    // Test 1: Security - Authentication Enforcement
    // -------------------------------------------------------------
    const unauthGet = await makeRequest('GET', '/api/reports');
    const unauthPost = await makeRequest('POST', '/api/reports/upload');
    assert(
      unauthGet.status === 401 && unauthPost.status === 401,
      'Security: Report endpoints strictly reject unauthenticated requests with 401 Unauthorized'
    );

    // -------------------------------------------------------------
    // Test 2: Validation - Reject Upload When No File is Attached
    // -------------------------------------------------------------
    const noFileRes = await makeMultipartRequest(
      '/api/reports/upload',
      { member_id: familyMemberAId },
      null,
      tokenA
    );
    assert(
      noFileRes.status === 400 && noFileRes.data.message.includes('No medical document was uploaded'),
      'Rejects upload requests with 400 when no document file is attached'
    );

    // -------------------------------------------------------------
    // Test 3: Validation - Reject Unsupported File Formats
    // -------------------------------------------------------------
    const badFile = {
      fieldname: 'report',
      filename: 'malicious_script.exe',
      contentType: 'application/x-msdownload',
      content: Buffer.from('Binary executable data')
    };
    const badTypeRes = await makeMultipartRequest(
      '/api/reports/upload',
      { member_id: familyMemberAId },
      badFile,
      tokenA
    );
    assert(
      badTypeRes.status === 400 && badTypeRes.data.message.includes('Invalid file type'),
      'Security: Rejects forbidden file extensions (only PDF and laboratory images allowed)'
    );

    // -------------------------------------------------------------
    // Test 4: Validation - Reject Upload for Unauthorized Family Member
    // -------------------------------------------------------------
    const pdfBuffer = generateSampleLabPdf('Ramesh Sharma', 71);
    const validPdfFile = {
      fieldname: 'report',
      filename: 'Comprehensive_Blood_Panel.pdf',
      contentType: 'application/pdf',
      content: pdfBuffer
    };

    const unauthorizedMemberRes = await makeMultipartRequest(
      '/api/reports/upload',
      { member_id: 999999 }, // Non-existent or unauthorized
      validPdfFile,
      tokenA
    );
    assert(
      unauthorizedMemberRes.status === 404,
      'Rejects document upload when target family member does not belong to the user'
    );

    // -------------------------------------------------------------
    // Test 5: Upload Medical Report & Run OCR Text Extraction
    // -------------------------------------------------------------
    const uploadRes = await makeMultipartRequest(
      '/api/reports/upload',
      {
        member_id: familyMemberAId,
        report_type: 'Comprehensive Hematology & Metabolic Screen',
        user_consent: 'true'
      },
      validPdfFile,
      tokenA
    );

    assert(
      uploadRes.status === 201 && 
      uploadRes.data.success && 
      uploadRes.data.data.fileName === 'Comprehensive_Blood_Panel.pdf' &&
      uploadRes.data.data.ocrStatus === 'completed' &&
      (uploadRes.data.data.aiStatus === 'completed' || uploadRes.data.data.aiAvailable === false),
      'Uploads PDF report, executes OCR text extraction, and records honest OCR/AI status',
      `Status: ${uploadRes.status}, OCR: ${uploadRes.data?.data?.ocrStatus}, AI: ${uploadRes.data?.data?.aiStatus}`
    );

    uploadedReportId = uploadRes.data.data.id;

    // Verify file exists in private storage outside public root
    const [dbReport] = await query('SELECT file_path FROM medical_reports WHERE id = ?', [uploadedReportId]);
    storedFilePath = dbReport[0]?.file_path;
    assert(
      storedFilePath && fs.existsSync(storedFilePath) && !storedFilePath.includes('public'),
      'Secure Storage: Report file is stored in private directory outside public web root'
    );

    // -------------------------------------------------------------
    // Test 6: AI Clinical Biomarker Extraction & Analysis
    // -------------------------------------------------------------
    const reportData = uploadRes.data.data;
    const biomarkers = reportData.biomarkers || [];
    const hasFbs = biomarkers.some(b => b.name.includes('Glucose') || b.name.includes('Sugar'));
    const hasHb = biomarkers.some(b => b.name.includes('Hemoglobin'));
    const hasVitD = biomarkers.some(b => b.name.includes('Vitamin D'));

    assert(
      biomarkers.length >= 3 && hasFbs && hasHb && hasVitD,
      'AI Analysis: Accurately extracts clinical biomarkers (Fasting Sugar, Hemoglobin, Vitamin D3)',
      `Extracted: ${biomarkers.map(b => b.name).join(', ')}`
    );

    // -------------------------------------------------------------
    // Test 7: Nutritional Deficiency Detection & Guidance
    // -------------------------------------------------------------
    const nutritionalInsights = reportData.nutritionalInsights || [];
    const hasNutritionalGuidance = nutritionalInsights.some(
      n => n.nutrient.includes('Vitamin D') || n.nutrient.includes('Iron')
    );

    assert(
      hasNutritionalGuidance && nutritionalInsights.length > 0 &&
      Array.isArray(nutritionalInsights[0].recommendedFoods) &&
      nutritionalInsights[0].recommendedFoods.length > 0,
      'Nutritional Guidance: Detects nutrient deficiencies and provides recommended whole foods'
    );

    // -------------------------------------------------------------
    // Test 8: Mandatory Clinical Disclaimer & Questions for Doctor
    // -------------------------------------------------------------
    const disclaimer = reportData.medicalDisclaimer || '';
    const doctorQuestions = reportData.suggestedQuestionsForDoctor || [];

    assert(
      disclaimer.includes('MediWise is an AI-powered educational healthcare assistant') &&
      disclaimer.includes('qualified healthcare professional') &&
      doctorQuestions.length >= 2,
      'Clinical Safety: Mandates educational disclaimer and outputs tailored questions for the doctor'
    );

    // -------------------------------------------------------------
    // Test 8b: Differential Testing (Sample A Normal vs Sample B Abnormal)
    // -------------------------------------------------------------
    const normalPdfBuffer = generateSampleLabPdf('Healthy Citizen', 34, [
      'PATIENT: Healthy Citizen | AGE: 34',
      'Hemoglobin: 14.5 g/dL (Ref: 13.0 - 17.0)',
      'Fasting Blood Sugar: 86 mg/dL (Ref: 70 - 99)',
      'Total Cholesterol: 170 mg/dL (Ref: 125 - 200)'
    ]);
    const normalRes = await makeMultipartRequest(
      '/api/reports/upload',
      {
        member_id: familyMemberAId,
        report_type: 'Normal Wellness Screen',
        user_consent: 'true'
      },
      {
        fieldname: 'report',
        filename: 'Normal_Blood_Panel.pdf',
        contentType: 'application/pdf',
        content: normalPdfBuffer
      },
      tokenA
    );
    const normalData = normalRes.data?.data;
    assert(
      normalRes.status === 201 &&
      normalData.abnormalCount === 0 &&
      (normalData.nutritionalInsights || []).length === 0,
      'Medical Safety: Normal report produces zero abnormal flags and zero invented Vitamin D/B12/Iron deficiencies'
    );
    // Clean up normal test report so Test 11 count remains accurate
    if (normalData?.id) {
      await makeRequest('DELETE', `/api/reports/${normalData.id}`, null, tokenA);
    }

    // -------------------------------------------------------------
    // Test 8c: Image (PNG) Upload Acceptance & Unreadable Image Handling
    // -------------------------------------------------------------
    // 1x1 transparent PNG magic bytes + IHDR/IDAT/IEND
    const minimalPng = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );
    const pngRes = await makeMultipartRequest(
      '/api/reports/upload',
      {
        member_id: familyMemberAId,
        report_type: 'Scanned Image Report',
        user_consent: 'true'
      },
      {
        fieldname: 'report',
        filename: 'blank_scan.png',
        contentType: 'image/png',
        content: minimalPng
      },
      tokenA
    );
    // Multer accepts PNG & OCR runs; since 1x1 blank PNG has no text, backend returns 422 "Unable to read this report" (no fake data!)
    assert(
      pngRes.status === 422 && pngRes.data?.message?.includes('Unable to read this report'),
      'Image Upload & OCR Safety: Accepts PNG image via Multer, runs Tesseract OCR, and refuses to invent fake results for unreadable scan'
    );
    // Clean up failed-OCR PNG record from DB/disk if stored
    const [pngRows] = await query("SELECT id, file_path FROM medical_reports WHERE user_id = ? AND file_name = 'blank_scan.png'", [userAId]);
    for (const r of pngRows) {
      if (r.file_path && fs.existsSync(r.file_path)) fs.unlinkSync(r.file_path);
      await query('DELETE FROM medical_reports WHERE id = ?', [r.id]);
    }

    // -------------------------------------------------------------
    // Test 9: Get Single Report by ID
    // -------------------------------------------------------------
    const singleReportRes = await makeRequest('GET', `/api/reports/${uploadedReportId}`, null, tokenA);
    assert(
      singleReportRes.status === 200 && 
      singleReportRes.data.data.id === String(uploadedReportId) &&
      singleReportRes.data.data.patientName === 'Ramesh Sharma',
      'Retrieves single report details with joined patient and analysis metadata'
    );

    // -------------------------------------------------------------
    // Test 10: Re-Analyze Report Endpoint
    // -------------------------------------------------------------
    const reanalyzeRes = await makeRequest('POST', `/api/reports/${uploadedReportId}/analyze`, {}, tokenA);
    assert(
      reanalyzeRes.status === 200 && reanalyzeRes.data.success && reanalyzeRes.data.data.biomarkers.length > 0,
      'Re-analysis endpoint successfully re-runs AI extraction pipeline on stored report text'
    );

    // -------------------------------------------------------------
    // Test 11: List Reports for User A
    // -------------------------------------------------------------
    const listReportsRes = await makeRequest('GET', '/api/reports', null, tokenA);
    assert(
      listReportsRes.status === 200 && listReportsRes.data.count === 1,
      'Lists all uploaded medical reports for the authenticated user'
    );

    // -------------------------------------------------------------
    // Test 12: Secure File Download Endpoint
    // -------------------------------------------------------------
    const downloadRes = await makeRequest('GET', `/api/reports/${uploadedReportId}/download`, null, tokenA);
    assert(
      downloadRes.status === 200 && 
      downloadRes.headers['content-disposition'] && 
      downloadRes.headers['content-disposition'].includes('Comprehensive_Blood_Panel.pdf'),
      'Secure Download: Correctly serves file download with valid Content-Disposition attachment header'
    );

    // -------------------------------------------------------------
    // Test 13: Strict Tenant Isolation - User B Cannot Access User A\'s Report
    // -------------------------------------------------------------
    const bViewReport = await makeRequest('GET', `/api/reports/${uploadedReportId}`, null, tokenB);
    const bAnalyzeReport = await makeRequest('POST', `/api/reports/${uploadedReportId}/analyze`, {}, tokenB);
    const bDownloadReport = await makeRequest('GET', `/api/reports/${uploadedReportId}/download`, null, tokenB);
    const bDeleteReport = await makeRequest('DELETE', `/api/reports/${uploadedReportId}`, null, tokenB);

    assert(
      bViewReport.status === 404 && 
      bAnalyzeReport.status === 404 && 
      bDownloadReport.status === 404 && 
      bDeleteReport.status === 404,
      'Strict Tenant Isolation: User B cannot view, analyze, download, or delete User A medical reports',
      `View: ${bViewReport.status}, Analyze: ${bAnalyzeReport.status}, Download: ${bDownloadReport.status}, Delete: ${bDeleteReport.status}`
    );

    // -------------------------------------------------------------
    // Test 14: Report Deletion & Disk Cleanup
    // -------------------------------------------------------------
    const deleteRes = await makeRequest('DELETE', `/api/reports/${uploadedReportId}`, null, tokenA);
    const [checkDb] = await query('SELECT COUNT(*) as c FROM medical_reports WHERE id = ?', [uploadedReportId]);
    const fileExistsOnDisk = fs.existsSync(storedFilePath);

    assert(
      deleteRes.status === 200 && checkDb[0].c === 0 && !fileExistsOnDisk,
      'Deletion & Cleanup: Permanently deletes report from MySQL and removes physical file from disk'
    );

  } catch (error) {
    console.error('Fatal error during Phase 6 test execution:', error);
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
    console.log('🎉 PHASE 6 IMPLEMENTATION & VERIFICATION SUCCESSFUL!\n');
    process.exit(0);
  } else {
    console.error('⚠️ SOME PHASE 6 TESTS FAILED. PLEASE REVIEW LOGS.\n');
    process.exit(1);
  }
}

runReportTestSuite();
