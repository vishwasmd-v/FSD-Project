/**
 * MediWise Healthcare Platform
 * Phase 2 Database Verification & Test Script
 */

const { testConnection, query, dbConfig } = require('../config/db');

async function runDatabaseAudit() {
  console.log('===========================================================');
  console.log('  MEDIWISE PHASE 2: DATABASE CONNECTION & AUDIT TEST');
  console.log('===========================================================');
  console.log(`Target Host: ${dbConfig.host}:${dbConfig.port}`);
  console.log(`Database:    ${dbConfig.database}`);
  console.log(`User:        ${dbConfig.user}`);
  console.log('-----------------------------------------------------------');

  const status = await testConnection();

  if (!status.success) {
    console.error('❌ DATABASE CONNECTION TEST: FAILED');
    console.error(`Error Code:    ${status.code || 'UNKNOWN'}`);
    console.error(`Error Message: ${status.message}`);
    console.error('-----------------------------------------------------------');
    console.error('📋 REMEDY & TROUBLESHOOTING:');
    console.error(`👉 ${status.remedy}`);
    console.log('===========================================================');
    process.exit(1);
  }

  console.log('✅ DATABASE CONNECTION TEST: SUCCESSFUL');
  console.log(`MySQL Server Version: ${status.serverVersion}`);
  console.log('-----------------------------------------------------------');

  // Verify core tables
  try {
    const [tables] = await query('SHOW TABLES');
    const tableNames = tables.map(t => Object.values(t)[0]);
    console.log(`Total Tables Found (${tableNames.length}):`, tableNames.join(', '));

    // Check hospitals count
    if (tableNames.includes('hospitals')) {
      const [hospRows] = await query('SELECT city, COUNT(*) as count FROM hospitals GROUP BY city');
      console.log('\nHospital Records by City:');
      hospRows.forEach(row => {
        console.log(`  - ${row.city}: ${row.count} hospitals`);
      });
    }

    console.log('===========================================================');
    console.log('  PHASE 2 DATABASE STATUS: READY FOR PHASE 3');
    console.log('===========================================================');
    process.exit(0);
  } catch (err) {
    console.error('Error verifying tables:', err.message);
    process.exit(1);
  }
}

runDatabaseAudit();
