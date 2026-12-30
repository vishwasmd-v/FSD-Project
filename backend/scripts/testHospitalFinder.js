/**
 * MediWise Healthcare Platform
 * Phase 4 Automated Hospital Finder & Recommendation Engine Test Suite
 */

const http = require('http');
const app = require('../server');
const { query } = require('../config/db');
const { generateToken } = require('../controllers/authController');

let server;
const TEST_PORT = 5002;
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

async function runHospitalTestSuite() {
  console.log('===========================================================');
  console.log('  MEDIWISE PHASE 4: HOSPITAL FINDER & RECOMMENDATION TESTS ');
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

  // Start test server on dedicated port 5002
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, resolve);
  });
  console.log(`Test server running on ${BASE_URL}\n`);

  try {
    // -------------------------------------------------------------
    // Test 1: Sourced Hospital Listing (All 17 seeded hospitals returned)
    // -------------------------------------------------------------
    const resAll = await makeRequest('GET', '/api/hospitals');
    assert(
      resAll.status === 200 && resAll.data.success && resAll.data.count === 17,
      'Returns all 17 owner-requested hospitals in Bengaluru and Mysuru',
      `Got count: ${resAll.data?.count}, status: ${resAll.status}`
    );

    // -------------------------------------------------------------
    // Test 2: Verification Status & Zero Fabricated Data Audit
    // -------------------------------------------------------------
    const allHospitals = resAll.data?.data || [];
    const pendingHospitals = allHospitals.filter(h => h.verification_status === 'pending');
    const sourceVerified = allHospitals.every(h => h.data_source === 'owner_reference');
    const noFabricatedRatings = allHospitals.every(h => h.rating === null || h.rating_source !== null);

    assert(
      pendingHospitals.length === 17 && sourceVerified && noFabricatedRatings,
      'All 17 seeded hospitals marked as pending verification with owner_reference source (zero fabricated ratings)',
      `Pending: ${pendingHospitals.length}/17, SourceVerified: ${sourceVerified}`
    );

    // -------------------------------------------------------------
    // Test 3: City Filtering - Bengaluru (12 hospitals)
    // -------------------------------------------------------------
    const resBlr = await makeRequest('GET', '/api/hospitals?city=Bengaluru');
    assert(
      resBlr.status === 200 && resBlr.data.count === 12 && resBlr.data.data.every(h => h.city === 'Bengaluru'),
      'Filters hospitals strictly by city: Bengaluru returns all 12 Bengaluru hospitals',
      `Count: ${resBlr.data?.count}`
    );

    // -------------------------------------------------------------
    // Test 4: City Filtering - Mysuru (5 hospitals)
    // -------------------------------------------------------------
    const resMys = await makeRequest('GET', '/api/hospitals?city=Mysuru');
    assert(
      resMys.status === 200 && resMys.data.count === 5 && resMys.data.data.every(h => h.city === 'Mysuru'),
      'Filters hospitals strictly by city: Mysuru returns exactly 5 hospitals',
      `Count: ${resMys.data?.count}`
    );

    // -------------------------------------------------------------
    // Test 5: Locality Filtering - Basavanagudi
    // -------------------------------------------------------------
    const resLocality = await makeRequest('GET', '/api/hospitals?locality=Basavanagudi');
    const basavanagudiNames = resLocality.data?.data?.map(h => h.name) || [];
    const expectedBasavanagudi = [
      'BMS Hospital', 
      'HIMAS Hospital', 
      'The Bangalore Hospitals', 
      'Rangadore Memorial Hospital',
      'Bharathi Multispeciality Hospital'
    ];
    const matchedLocality = expectedBasavanagudi.every(name => basavanagudiNames.includes(name));

    assert(
      resLocality.status === 200 && basavanagudiNames.length === 5 && matchedLocality,
      'Filters hospitals by locality: Basavanagudi returns all 5 Basavanagudi facilities',
      `Found: ${basavanagudiNames.join(', ')}`
    );

    // -------------------------------------------------------------
    // Test 6: Specialty Filtering - Cardiology
    // -------------------------------------------------------------
    const resCardio = await makeRequest('GET', '/api/hospitals?specialty=Cardiology');
    const cardioHospitals = resCardio.data?.data || [];
    const allHaveCardio = cardioHospitals.every(h => h.specialties.includes('Cardiology'));

    assert(
      resCardio.status === 200 && cardioHospitals.length >= 8 && allHaveCardio,
      'Filters hospitals by medical specialty (Cardiology)',
      `Count: ${cardioHospitals.length}`
    );

    // -------------------------------------------------------------
    // Test 7: Text Search Query (e.g. "Apollo")
    // -------------------------------------------------------------
    const resSearch = await makeRequest('GET', '/api/hospitals?search=Apollo');
    const apolloHospitals = resSearch.data?.data || [];
    const apolloNames = apolloHospitals.map(h => h.name);

    assert(
      resSearch.status === 200 && apolloHospitals.length === 2 &&
      apolloNames.includes('Apollo Hospitals') && apolloNames.includes('Apollo BGS Hospitals'),
      'Search query accurately matches hospital names across cities',
      `Found: ${apolloNames.join(', ')}`
    );

    // -------------------------------------------------------------
    // Test 8: Missing Treatment Price Integrity ("Price not available")
    // -------------------------------------------------------------
    const bms = allHospitals.find(h => h.name === 'BMS Hospital');
    const resTreatments = await makeRequest('GET', `/api/hospitals/${bms.id}/treatments`);
    const treatments = resTreatments.data?.data || [];
    const unverifiedPriceDisplay = treatments.every(t => 
      t.min_cost === null ? t.display_cost === 'Price not available – Contact hospital' : true
    );

    assert(
      resTreatments.status === 200 && unverifiedPriceDisplay && treatments.length > 0,
      'Unverified treatment estimates strictly display "Price not available – Contact hospital"',
      `Display cost: ${treatments[0]?.display_cost}`
    );

    // -------------------------------------------------------------
    // Test 9: Directory Endpoints (Cities and Localities)
    // -------------------------------------------------------------
    const resCities = await makeRequest('GET', '/api/hospitals/directory/cities');
    const cityList = resCities.data?.data?.map(c => c.city) || [];
    assert(
      resCities.status === 200 && cityList.includes('Bengaluru') && cityList.includes('Mysuru'),
      'Directory endpoint returns distinct cities and mapped localities',
      `Cities: ${cityList.join(', ')}`
    );

    // -------------------------------------------------------------
    // Test 10: Directory Endpoints (Specialties)
    // -------------------------------------------------------------
    const resSpecs = await makeRequest('GET', '/api/hospitals/directory/specialties');
    const specs = resSpecs.data?.data || [];
    assert(
      resSpecs.status === 200 && specs.includes('Cardiology') && specs.includes('Orthopedics') && specs.includes('General Medicine'),
      'Directory endpoint returns distinct clinical specialties',
      `Specialties: ${specs.slice(0, 4).join(', ')}...`
    );

    // -------------------------------------------------------------
    // Test 11: Single Hospital by ID & 404 Handling
    // -------------------------------------------------------------
    const resSingle = await makeRequest('GET', `/api/hospitals/${bms.id}`);
    const resNotFound = await makeRequest('GET', '/api/hospitals/99999');

    assert(
      resSingle.status === 200 && resSingle.data.data.name === 'BMS Hospital' &&
      resNotFound.status === 404 && !resNotFound.data.success,
      'Hospital detail endpoint returns single hospital and handles non-existent IDs with 404',
      `Single status: ${resSingle.status}, 404 status: ${resNotFound.status}`
    );

    // -------------------------------------------------------------
    // Test 12: Recommendation Engine - Within Budget & Transparent Rationale
    // -------------------------------------------------------------
    const resRecWithin = await makeRequest(
      'GET', 
      '/api/hospitals/recommendations?city=Bengaluru&specialty=Cardiology&maxBudget=1000'
    );
    const recWithin = resRecWithin.data?.results?.within_budget || [];
    const recUnavail = resRecWithin.data?.results?.price_unavailable || [];

    assert(
      resRecWithin.status === 200 && 
      recWithin.length >= 4 && 
      recWithin[0].name === 'BMS Hospital' &&
      recWithin.some(h => h.name === 'Apollo Hospitals') &&
      recWithin[0].recommendationRationale.includes('within your specified budget') &&
      recUnavail.length > 0 &&
      recUnavail[0].recommendationRationale.includes('Official treatment tariff is unverified or unavailable'),
      'Recommendation engine categorizes within-budget hospitals (prioritizing lowest verified fee) and unverified hospitals cleanly',
      `Within count: ${recWithin.length}, First: ${recWithin[0]?.name}, Unavailable count: ${recUnavail.length}`
    );

    // -------------------------------------------------------------
    // Test 13: Recommendation Engine - Slightly Above Budget
    // -------------------------------------------------------------
    // Apollo Cardiology (Dr. K B Prasad) is ₹1,000. At maxBudget=850, 125% = 1062.5 so ₹1,000 is slightly above budget
    const resRecAbove = await makeRequest(
      'GET', 
      '/api/hospitals/recommendations?city=Bengaluru&specialty=Cardiology&maxBudget=850'
    );
    const recAbove = resRecAbove.data?.results?.slightly_above_budget || [];

    assert(
      resRecAbove.status === 200 &&
      recAbove.length > 0 &&
      recAbove.some(h => h.name === 'Apollo Hospitals') &&
      recAbove[0].recommendationRationale.includes('slightly above your budget'),
      'Recommendation engine identifies hospitals slightly above budget with excess calculation',
      `Slightly above count: ${recAbove.length}`
    );

    // -------------------------------------------------------------
    // Test 14: Security - Sync Places requires authentication (401)
    // -------------------------------------------------------------
    const resSyncUnauth = await makeRequest('POST', `/api/hospitals/${bms.id}/sync-places`);
    assert(
      resSyncUnauth.status === 401,
      'Security: Sync Places API rejects unauthenticated requests with 401 Unauthorized',
      `Status: ${resSyncUnauth.status}`
    );

    // Create temporary citizen and admin users in MySQL for role-based tests
    const [citizenInsert] = await query(
      `INSERT INTO users (full_name, email, email_verified, password_hash, role) 
       VALUES ('Finder Test Citizen', 'finder_citizen@medwise.local', TRUE, '$2b$12$eXampleDummyBcryptHashPlaceholder123456', 'citizen')`
    );
    const testCitizenId = citizenInsert.insertId;

    const [adminInsert] = await query(
      `INSERT INTO users (full_name, email, email_verified, password_hash, role) 
       VALUES ('Finder Test Admin', 'finder_admin@medwise.local', TRUE, '$2b$12$eXampleDummyBcryptHashPlaceholder123456', 'hospital_admin')`
    );
    const testAdminId = adminInsert.insertId;

    // -------------------------------------------------------------
    // Test 15: Security - Sync Places rejects non-admin users (403)
    // -------------------------------------------------------------
    const citizenToken = generateToken({ id: testCitizenId, email: 'finder_citizen@medwise.local', role: 'citizen' });
    const resSyncForbidden = await makeRequest('POST', `/api/hospitals/${bms.id}/sync-places`, {}, citizenToken);
    assert(
      resSyncForbidden.status === 403,
      'Security: Sync Places API rejects citizen role with 403 Forbidden',
      `Status: ${resSyncForbidden.status}`
    );

    // -------------------------------------------------------------
    // Test 16: Google Places Integration - Graceful Fallback
    // -------------------------------------------------------------
    const adminToken = generateToken({ id: testAdminId, email: 'finder_admin@medwise.local', role: 'hospital_admin' });
    const resSyncAdmin = await makeRequest('POST', `/api/hospitals/${bms.id}/sync-places`, {}, adminToken);
    assert(
      resSyncAdmin.status === 200 && 
      resSyncAdmin.data.success === false && 
      resSyncAdmin.data.message.includes('Google Maps API key not configured'),
      'Google Places Service falls back gracefully when API key is unconfigured without throwing 500 error',
      `Message: ${resSyncAdmin.data?.message}`
    );

    // Clean up temporary test users
    await query('DELETE FROM users WHERE id IN (?, ?)', [testCitizenId, testAdminId]);

  } catch (error) {
    console.error('Fatal error during test suite execution:', error);
    failedCount++;
  } finally {
    if (server) {
      await new Promise(resolve => server.close(resolve));
    }
  }

  console.log('\n===========================================================');
  console.log(`  TEST RESULTS: ${passedCount} PASSED, ${failedCount} FAILED  `);
  console.log('===========================================================');

  if (failedCount === 0) {
    console.log('🎉 PHASE 4 IMPLEMENTATION & VERIFICATION SUCCESSFUL!\n');
    process.exit(0);
  } else {
    console.error('⚠️ SOME PHASE 4 TESTS FAILED. PLEASE REVIEW LOGS.\n');
    process.exit(1);
  }
}

runHospitalTestSuite();
