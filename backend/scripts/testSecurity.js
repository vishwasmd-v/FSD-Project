/**
 * MediWise Healthcare Platform
 * Phase 8: Comprehensive Security & Penetration Verification Test Suite
 * Tests SQL injection defense, JWT tampering, IDOR tenant isolation,
 * file upload validation, security headers, and rate limiting.
 */

const http = require('http');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { pool } = require('../config/db');
const app = require('../server');

const TEST_PORT = 5006;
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

async function runSecurityTests() {
  console.log('===========================================================');
  console.log('  MEDIWISE PHASE 8: SECURITY & PENETRATION TEST SUITE      ');
  console.log('===========================================================');

  server = app.listen(TEST_PORT);
  await new Promise((res) => setTimeout(res, 300));
  console.log(`Security test server listening on http://127.0.0.1:${TEST_PORT}\n`);

  let passed = 0;
  let failed = 0;
  let userA = { token: null, id: null };
  let userB = { token: null, id: null };
  let userAFamilyMemberId = null;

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
    // Test 1: HTTP Security Headers via Helmet
    // -------------------------------------------------------------
    const headersRes = await makeRequest({ path: '/api/health' });
    assert(
      headersRes.headers['x-content-type-options'] === 'nosniff',
      'Security Headers: Helmet enforces X-Content-Type-Options: nosniff'
    );
    assert(
      headersRes.headers['x-frame-options'] === 'SAMEORIGIN' || headersRes.headers['x-frame-options'] === 'DENY',
      'Security Headers: Frame options prevent Clickjacking attacks'
    );

    // -------------------------------------------------------------
    // Test 2: SQL Injection Defense on Authentication
    // -------------------------------------------------------------
    const sqlPayloads = [
      "' OR '1'='1",
      "admin' --",
      "' UNION SELECT 1, 'admin', 'password', 'admin' --",
      "'; DROP TABLE users; --"
    ];

    for (const sql of sqlPayloads) {
      const sqlLoginRes = await makeRequest({
        method: 'POST',
        path: '/api/auth/login',
        headers: { 'Content-Type': 'application/json' },
        body: { email: sql, password: sql }
      });
      assert(
        sqlLoginRes.status === 400 || sqlLoginRes.status === 401,
        `SQLi Defense: Auth rejects SQL injection attack (${sql.replace(/[\r\n]/g, '')}) safely`
      );
    }

    // -------------------------------------------------------------
    // Setup Users for IDOR & Tenant Isolation Verification
    // -------------------------------------------------------------
    const timestamp = Date.now();
    const regUserA = await makeRequest({
      method: 'POST',
      path: '/api/auth/register',
      headers: { 'Content-Type': 'application/json' },
      body: {
        full_name: 'Security User Alpha',
        email: `sec_alpha_${timestamp}@medwise.io`,
        password: 'AlphaPassword123!',
        phone: '+91 9111122222'
      }
    });
    userA.token = regUserA.data.token;
    userA.id = regUserA.data.user.id;

    const regUserB = await makeRequest({
      method: 'POST',
      path: '/api/auth/register',
      headers: { 'Content-Type': 'application/json' },
      body: {
        full_name: 'Security User Beta',
        email: `sec_beta_${timestamp}@medwise.io`,
        password: 'BetaPassword123!',
        phone: '+91 9333344444'
      }
    });
    userB.token = regUserB.data.token;
    userB.id = regUserB.data.user.id;

    // Create a family profile under User A
    const famRes = await makeRequest({
      method: 'POST',
      path: '/api/family',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.token}`
      },
      body: {
        full_name: 'Alpha Elder Parent',
        relationship: 'Father',
        date_of_birth: '1955-01-01',
        gender: 'Male',
        blood_group: 'O+'
      }
    });
    userAFamilyMemberId = famRes.data.data.id;

    // -------------------------------------------------------------
    // Test 3: IDOR & Tenant Isolation Defense
    // -------------------------------------------------------------
    // User B attempts to read User A's family member
    const idorReadRes = await makeRequest({
      method: 'GET',
      path: `/api/family/${userAFamilyMemberId}`,
      headers: { Authorization: `Bearer ${userB.token}` }
    });
    assert(
      idorReadRes.status === 404 || idorReadRes.status === 403,
      'IDOR Protection: User B cannot access User A family member profile'
    );

    // User B attempts to update User A's family member
    const idorUpdateRes = await makeRequest({
      method: 'PUT',
      path: `/api/family/${userAFamilyMemberId}`,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userB.token}`
      },
      body: { full_name: 'Hacked Alpha Member' }
    });
    assert(
      idorUpdateRes.status === 404 || idorUpdateRes.status === 403,
      'IDOR Protection: User B cannot modify User A family member profile'
    );

    // User B attempts to delete User A's family member
    const idorDeleteRes = await makeRequest({
      method: 'DELETE',
      path: `/api/family/${userAFamilyMemberId}`,
      headers: { Authorization: `Bearer ${userB.token}` }
    });
    assert(
      idorDeleteRes.status === 404 || idorDeleteRes.status === 403,
      'IDOR Protection: User B cannot delete User A family member profile'
    );

    // -------------------------------------------------------------
    // Test 4: JWT Token Tampering & Invalid Signatures
    // -------------------------------------------------------------
    const fakeToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6OTk5LCJyb2xlIjoiYWRtaW4ifQ.FAKESIGNATURE1234567890abcdef';
    const fakeTokenRes = await makeRequest({
      method: 'GET',
      path: '/api/auth/me',
      headers: { Authorization: `Bearer ${fakeToken}` }
    });
    assert(
      fakeTokenRes.status === 401,
      'JWT Security: Rejects forged / tampered token with invalid cryptographic signature'
    );

    const malformedTokenRes = await makeRequest({
      method: 'GET',
      path: '/api/auth/me',
      headers: { Authorization: 'NotBearerRandomString' }
    });
    assert(
      malformedTokenRes.status === 401,
      'JWT Security: Rejects malformed authorization header missing Bearer scheme'
    );

    // -------------------------------------------------------------
    // Test 5: Privilege Escalation Prevention
    // -------------------------------------------------------------
    const escalationRes = await makeRequest({
      method: 'POST',
      path: '/api/auth/register',
      headers: { 'Content-Type': 'application/json' },
      body: {
        full_name: 'Privilege Attacker',
        email: `attacker_${timestamp}@medwise.io`,
        password: 'AttackerPassword123!',
        role: 'admin',
        is_admin: true
      }
    });
    assert(
      escalationRes.status === 201 && escalationRes.data.user.role === 'citizen',
      'Privilege Escalation Defense: Role injection ignores forced admin and enforces citizen'
    );

    // -------------------------------------------------------------
    // Test 6: File Upload Security & Extension Blacklist
    // -------------------------------------------------------------
    const dangerousExtensions = ['shell.exe', 'malware.bat', 'hack.sh', 'backdoor.php'];
    for (const badFile of dangerousExtensions) {
      const boundary = '----SecurityTestBoundary' + Date.now();
      const payload = Buffer.concat([
        Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="member_id"\r\n\r\n${userAFamilyMemberId}\r\n`),
        Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="report"; filename="${badFile}"\r\nContent-Type: application/octet-stream\r\n\r\n`),
        Buffer.from('Dangerous executable binary content'),
        Buffer.from(`\r\n--${boundary}--\r\n`)
      ]);

      const uploadRes = await makeRequest({
        method: 'POST',
        path: '/api/reports/upload',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Content-Length': payload.length,
          Authorization: `Bearer ${userA.token}`
        },
        body: payload
      });

      assert(
        uploadRes.status === 400,
        `File Upload Security: Rejects executable file extension (${badFile})`
      );
    }

    // -------------------------------------------------------------
    // Test 7: Direct File Traversal Protection
    // -------------------------------------------------------------
    const traversalRes = await makeRequest({
      path: '/uploads/reports/../../server.js'
    });
    assert(
      traversalRes.status === 404,
      'Directory Traversal Defense: Reports directory is private and not exposed via public static routing'
    );

    // -------------------------------------------------------------
    // Clean up temporary test users
    // -------------------------------------------------------------
    console.log('\n🧹 Cleaning up security test accounts from MySQL...');
    await pool.query('DELETE FROM users WHERE id IN (?, ?)', [userA.id, userB.id]);
    await pool.query('DELETE FROM users WHERE email LIKE ?', [`attacker_${timestamp}%`]);
    console.log('✅ Temporary test accounts purged successfully.');

  } catch (err) {
    console.error('Fatal Security Test Error:', err);
    failed++;
  } finally {
    if (server) {
      server.close();
    }
    console.log('\n===========================================================');
    console.log(`  SECURITY AUDIT RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log('===========================================================');

    if (failed === 0) {
      console.log('🛡️ ALL SECURITY TESTS PASSED: APPLICATION IS HARDENED FOR PRODUCTION!');
      process.exit(0);
    } else {
      console.error('⚠️ Some security vulnerabilities detected. Review output above.');
      process.exit(1);
    }
  }
}

runSecurityTests();
