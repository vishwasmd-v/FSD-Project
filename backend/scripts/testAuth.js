/**
 * MediWise Healthcare Platform
 * Phase 3 Automated Authentication & Security Middleware Test Suite
 */

const http = require('http');
const app = require('../server');
const { query } = require('../config/db');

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

  try {
    // -------------------------------------------------------------
    // TEST 1: Health & Database Diagnostics
    // -------------------------------------------------------------
    const health = await makeRequest('GET', '/api/health');
    assert(health.status === 200 && health.data.database.status === 'connected', 
      'Health endpoint reports operational status and MySQL connectivity');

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
    // TEST 4: Successful Registration & Role Self-Assignment Prevention
    // -------------------------------------------------------------
    const regRes = await makeRequest('POST', '/api/auth/register', {
      full_name: 'Automated Test Citizen',
      email: testEmail,
      password: testPassword,
      phone: '9876543210',
      role: 'hospital_admin' // Intentionally try to escalate privileges
    });

    assert(regRes.status === 201 && regRes.data.success, 
      'Registers citizen successfully and returns JWT token');
    assert(regRes.data.user.role === 'citizen', 
      'Security: Prevents privilege escalation (role forced to citizen)');

    testUserId = regRes.data.user.id;

    // -------------------------------------------------------------
    // TEST 5: Direct MySQL Password Hash Verification (bcrypt)
    // -------------------------------------------------------------
    const [dbUsers] = await query('SELECT password_hash FROM users WHERE id = ?', [testUserId]);
    const hashInDb = dbUsers[0]?.password_hash || '';
    assert(hashInDb.startsWith('$2a$') || hashInDb.startsWith('$2b$'), 
      'Security: Password is encrypted with bcrypt hash ($2b$...) in MySQL');
    assert(hashInDb !== testPassword, 
      'Security: Plain text password is never stored in MySQL');

    // -------------------------------------------------------------
    // TEST 6: Duplicate Registration Prevention
    // -------------------------------------------------------------
    const dupRes = await makeRequest('POST', '/api/auth/register', {
      full_name: 'Duplicate Attempt',
      email: testEmail,
      password: testPassword
    });
    assert(dupRes.status === 409, 
      'Rejects duplicate account registration with 409 Conflict');

    // -------------------------------------------------------------
    // TEST 7: Login - Rejection with Wrong Password
    // -------------------------------------------------------------
    const wrongLogin = await makeRequest('POST', '/api/auth/login', {
      email: testEmail,
      password: 'WrongPassword123!'
    });
    assert(wrongLogin.status === 401 && wrongLogin.data.message.includes('Invalid email or password'), 
      'Rejects login with incorrect password (no username enumeration)');

    // -------------------------------------------------------------
    // TEST 8: Login - Success with Correct Password
    // -------------------------------------------------------------
    const loginRes = await makeRequest('POST', '/api/auth/login', {
      email: testEmail,
      password: testPassword
    });
    assert(loginRes.status === 200 && loginRes.data.token, 
      'Authenticates valid credentials and generates new JWT session');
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
    // Cleanup test user
    if (testUserId) {
      await query('DELETE FROM users WHERE id = ?', [testUserId]);
      console.log(`\n🧹 Cleaned up test user (ID: ${testUserId}) from MySQL.`);
    }

    server.close();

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
