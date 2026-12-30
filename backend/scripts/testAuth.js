/**
 * MediWise Healthcare Platform
 * Phase 3 Automated Authentication & Security Middleware Test Suite
 */

process.env.REQUIRE_EMAIL_OTP = 'true';

const http = require('http');
const crypto = require('crypto');
const app = require('../server');
const { query, pool } = require('../config/db');
const emailService = require('../services/emailService');
const { generateToken } = require('../controllers/authController');

let server;
const TEST_PORT = 5001;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

// Helper function to send HTTP requests to test server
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

async function runTestSuite() {
  console.log('===========================================================');
  console.log('  MEDIWISE PHASE 3: AUTH & SECURITY MIDDLEWARE TEST SUITE  ');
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

  // Start test server
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, resolve);
  });
  console.log(`Test server running on ${BASE_URL}\n`);

  const testEmail = `autotest_${Date.now()}@mediwise.health`;
  const testPassword = 'SecurePassword2026!';
  let authToken = null;
  let testUserId = null;
  let capturedEmails = [];

  emailService.setTransportForTesting(async (payload) => {
    capturedEmails.push(payload);
    return { id: `mock_email_${capturedEmails.length}` };
  });

  try {
    // -------------------------------------------------------------
    // TEST 1: Health & Database Diagnostics
    // -------------------------------------------------------------
    const health = await makeRequest('GET', '/api/health');
    assert(health.status === 200 && health.data.database.status === 'connected', 
      'Health endpoint reports operational status and database connectivity');

    // -------------------------------------------------------------
    // TEST 2: Registration Validation - Short Password Rejection
    // -------------------------------------------------------------
    const shortPwd = await makeRequest('POST', '/api/auth/register', {
      full_name: 'Test Citizen',
      email: testEmail,
      password: 'short'
    });
    assert(shortPwd.status === 400 && shortPwd.data.message.includes('8 characters'), 
      'Rejects registration with password shorter than 8 characters');

    // -------------------------------------------------------------
    // TEST 3: Registration Validation - Invalid Email Rejection
    // -------------------------------------------------------------
    const badEmail = await makeRequest('POST', '/api/auth/register', {
      full_name: 'Test Citizen',
      email: 'not-an-email',
      password: testPassword
    });
    assert(badEmail.status === 400 && badEmail.data.message.includes('valid email'), 
      'Rejects registration with malformed email address');

    // -------------------------------------------------------------
    // TEST 4: New User Registration Initiates OTP (Does Not Activate Account Yet)
    // -------------------------------------------------------------
    const regRes = await makeRequest('POST', '/api/auth/register', {
      full_name: 'Automated Test Citizen',
      email: testEmail,
      password: testPassword,
      phone: '9876543210',
      role: 'hospital_admin' // Intentionally try to escalate privileges
    });

    assert(
      regRes.status === 200 &&
        regRes.data.success &&
        regRes.data.requiresVerification === true &&
        !regRes.data.token &&
        !JSON.stringify(regRes.data).includes(capturedEmails[0]?.otp || 'NONE'),
      'Scenario 1 & 2: Sign up sends 6-digit OTP via email service without exposing OTP or issuing JWT'
    );

    const [preVerifyUsers] = await query('SELECT id FROM users WHERE email = ?', [testEmail]);
    const [pendingRows] = await query('SELECT otp_hash, password_hash FROM email_verifications WHERE email = ?', [testEmail]);
    const firstOtp = capturedEmails[0]?.otp;
    assert(
      preVerifyUsers.length === 0 &&
        pendingRows.length === 1 &&
        /^\d{6}$/.test(firstOtp || '') &&
        pendingRows[0].otp_hash !== firstOtp &&
        (pendingRows[0].password_hash.startsWith('$2a$') || pendingRows[0].password_hash.startsWith('$2b$')),
      'Security: Pending registration stores hashed OTP and bcrypt password before activation'
    );

    // -------------------------------------------------------------
    // TEST 5: Login Blocked for Unverified Account
    // -------------------------------------------------------------
    const unverifiedLogin = await makeRequest('POST', '/api/auth/login', {
      email: testEmail,
      password: testPassword
    });
    assert(
      unverifiedLogin.status === 403 && unverifiedLogin.data.requiresVerification === true && !unverifiedLogin.data.token,
      'Scenario 10: Blocks login for unverified pending account (403)'
    );

    // Also verify unverified users row (if pre-existing) is rejected at both /login and protect()
    const [tmpUnv] = await query(
      'INSERT INTO users (full_name, email, email_verified, password_hash, role) VALUES (?, ?, ?, ?, ?)',
      ['Temp Unverified', `unverified_${Date.now()}@mediwise.health`, false, pendingRows[0].password_hash, 'citizen']
    );
    const tmpUnvId = tmpUnv.insertId;
    const tmpToken = generateToken({ id: tmpUnvId, role: 'citizen', email: 'unverified@mediwise.health' });
    const blockedProtected = await makeRequest('GET', '/api/auth/me', null, tmpToken);
    await query('DELETE FROM users WHERE id = ?', [tmpUnvId]);
    assert(
      blockedProtected.status === 403 && blockedProtected.data.code === 'EMAIL_NOT_VERIFIED',
      'Security: Protected routes reject tokens belonging to unverified accounts (403)'
    );

    // -------------------------------------------------------------
    // TEST 6: Incorrect OTP Rejection & Attempt Limiting
    // -------------------------------------------------------------
    const wrongOtp = firstOtp === '000000' ? '111111' : '000000';
    const badOtpRes = await makeRequest('POST', '/api/auth/verify-otp', {
      email: testEmail,
      otp: wrongOtp
    });
    assert(
      badOtpRes.status === 400 && badOtpRes.data.code === 'INVALID_OTP' && badOtpRes.data.remainingAttempts === 4,
      'Scenario 4: Rejects incorrect OTP and decrements remaining attempts'
    );

    // Lock after 5 failed attempts
    for (let i = 0; i < 4; i++) {
      await makeRequest('POST', '/api/auth/verify-otp', { email: testEmail, otp: wrongOtp });
    }
    const lockedRes = await makeRequest('POST', '/api/auth/verify-otp', {
      email: testEmail,
      otp: firstOtp
    });
    assert(
      lockedRes.status === 429 && lockedRes.data.code === 'OTP_MAX_ATTEMPTS',
      'Scenario 4: Locks verification after max incorrect attempts (429)'
    );

    // -------------------------------------------------------------
    // TEST 7: Resend Cooldown Enforcement & Resend Success
    // -------------------------------------------------------------
    const cooldownRes = await makeRequest('POST', '/api/auth/resend-otp', { email: testEmail });
    assert(
      cooldownRes.status === 429 && cooldownRes.data.code === 'OTP_COOLDOWN',
      'Scenario 6: Enforces resend cooldown within 60 seconds (429)'
    );

    // Simulate cooldown elapsed
    await query('UPDATE email_verifications SET last_sent_at = ? WHERE email = ?', [
      new Date(Date.now() - 65 * 1000).toISOString().slice(0, 19).replace('T', ' '),
      testEmail
    ]);
    const resendRes = await makeRequest('POST', '/api/auth/resend-otp', { email: testEmail });
    const secondOtp = capturedEmails[1]?.otp;
    assert(
      resendRes.status === 200 && resendRes.data.success && capturedEmails.length === 2 && /^\d{6}$/.test(secondOtp || ''),
      'Scenario 6: Resends new OTP after cooldown expires'
    );

    // Verify expired OTP (>5 min old) is rejected
    await query('UPDATE email_verifications SET expires_at = ? WHERE email = ?', [
      new Date(Date.now() - 60 * 1000).toISOString().slice(0, 19).replace('T', ' '),
      testEmail
    ]);
    const expiredRes = await makeRequest('POST', '/api/auth/verify-otp', {
      email: testEmail,
      otp: secondOtp
    });
    assert(
      expiredRes.status === 400 && expiredRes.data.code === 'OTP_EXPIRED',
      'Scenario 5: Rejects expired OTP after 5-minute window (400 OTP_EXPIRED)'
    );

    // Restore valid expiry for successful verification
    await query('UPDATE email_verifications SET expires_at = ? WHERE email = ?', [
      new Date(Date.now() + 5 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' '),
      testEmail
    ]);

    // -------------------------------------------------------------
    // TEST 8: Successful OTP Verification & Privilege Escalation Defense
    // -------------------------------------------------------------
    const verifyRes = await makeRequest('POST', '/api/auth/verify-otp', {
      email: testEmail,
      otp: secondOtp
    });
    assert(
      verifyRes.status === 201 &&
        verifyRes.data.success &&
        verifyRes.data.user?.email_verified === true &&
        verifyRes.data.user?.role === 'citizen',
      'Scenario 3: Valid OTP verifies email, creates citizen account, and prevents role escalation'
    );
    testUserId = verifyRes.data.user?.id;

    // -------------------------------------------------------------
    // TEST 9: Direct Database Password Hash & Pending Cleanup Verification
    // -------------------------------------------------------------
    const [dbUsers] = await query('SELECT password_hash, email_verified FROM users WHERE id = ?', [testUserId]);
    const [leftoverPending] = await query('SELECT id FROM email_verifications WHERE email = ?', [testEmail]);
    const hashInDb = dbUsers[0]?.password_hash || '';
    assert(
      (hashInDb.startsWith('$2a$') || hashInDb.startsWith('$2b$')) &&
        hashInDb !== testPassword &&
        Boolean(dbUsers[0]?.email_verified) &&
        leftoverPending.length === 0,
      'Security: Password stored as bcrypt hash, email_verified=TRUE, and OTP record deleted'
    );

    // -------------------------------------------------------------
    // TEST 10: Duplicate Registration Prevention
    // -------------------------------------------------------------
    const dupRes = await makeRequest('POST', '/api/auth/register', {
      full_name: 'Duplicate Attempt',
      email: testEmail,
      password: testPassword
    });
    assert(
      dupRes.status === 409 && dupRes.data.message === 'This email is already registered. Please log in.',
      'Scenario 7: Rejects already-registered email with 409 and exact prompt message'
    );

    // -------------------------------------------------------------
    // TEST 11: Login - Rejection with Wrong Password
    // -------------------------------------------------------------
    const wrongLogin = await makeRequest('POST', '/api/auth/login', {
      email: testEmail,
      password: 'WrongPassword123!'
    });
    assert(
      wrongLogin.status === 401 && wrongLogin.data.message.includes('Invalid email or password'),
      'Scenario 9: Rejects login with incorrect password (no username enumeration)'
    );

    // -------------------------------------------------------------
    // TEST 12: Login - Success with Verified Credentials
    // -------------------------------------------------------------
    const loginRes = await makeRequest('POST', '/api/auth/login', {
      email: testEmail,
      password: testPassword
    });
    assert(
      loginRes.status === 200 && loginRes.data.token && loginRes.data.user?.email_verified === true,
      'Scenario 8: Authenticates verified credentials and generates JWT session'
    );
    authToken = loginRes.data.token;

    // -------------------------------------------------------------
    // TEST 9: Protected Route Rejection Without Token
    // -------------------------------------------------------------
    const noToken = await makeRequest('GET', '/api/auth/me');
    assert(noToken.status === 401, 
      'Security: Protected /api/auth/me rejects unauthenticated request (401)');

    // -------------------------------------------------------------
    // TEST 10: Protected Route Success With Valid Bearer Token
    // -------------------------------------------------------------
    const meRes = await makeRequest('GET', '/api/auth/me', null, authToken);
    assert(meRes.status === 200 && meRes.data.user.email === testEmail, 
      'Security: Protected /api/auth/me verifies token and returns user profile');

    // -------------------------------------------------------------
    // TEST 11: Profile Update via Protected Route
    // -------------------------------------------------------------
    const updateRes = await makeRequest('PUT', '/api/auth/profile', {
      full_name: 'Updated Citizen Name',
      phone: '9988776655'
    }, authToken);
    assert(updateRes.status === 200 && updateRes.data.user.full_name === 'Updated Citizen Name', 
      'Authenticated user can update profile details');

    // Verify in MySQL
    const [updatedDb] = await query('SELECT full_name, phone FROM users WHERE id = ?', [testUserId]);
    assert(updatedDb[0].full_name === 'Updated Citizen Name' && updatedDb[0].phone === '9988776655', 
      'Profile updates persist correctly in MySQL database');

    // -------------------------------------------------------------
    // TEST 12: Logout
    // -------------------------------------------------------------
    const logoutRes = await makeRequest('POST', '/api/auth/logout');
    assert(logoutRes.status === 200, 
      'Logout endpoint clears authentication session');

  } catch (err) {
    console.error('Unexpected test error:', err);
    failedCount++;
  } finally {
    emailService.clearTestingTransport();
    await query('DELETE FROM email_verifications WHERE email = ?', [testEmail]).catch(() => {});
    // Cleanup test user
    if (testUserId) {
      await query('DELETE FROM users WHERE id = ?', [testUserId]);
      console.log(`\n🧹 Cleaned up test user (ID: ${testUserId}) from database.`);
    }

    server.close();
    await pool.end().catch(() => {});

    console.log('\n===========================================================');
    console.log(`  TEST RESULTS: ${passedCount} PASSED, ${failedCount} FAILED  `);
    console.log('===========================================================');

    if (failedCount === 0) {
      console.log('🎉 PHASE 3 IMPLEMENTATION & VERIFICATION SUCCESSFUL!');
      process.exit(0);
    } else {
      console.error('⚠️ Phase 3 verification encountered errors.');
      process.exit(1);
    }
  }
}

runTestSuite();
