/**
 * MediWise Healthcare Platform
 * PostgreSQL / Neon Database Schema & Reference Seed Setup Script
 *
 * Usage:
 *   DATABASE_URL="postgres://..." node backend/scripts/setupPostgres.js
 *   or: npm run pg:setup  (auto-loads .env.local / .env / backend/.env)
 */

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const { getPostgresConnectionString } = require('../config/db');
const { seedOwnerHospitalFees } = require('./seedOwnerHospitalFees');

async function setupPostgres() {
  console.log('===========================================================');
  console.log('  MEDIWISE: NEON POSTGRESQL SCHEMA & SEED INITIALIZATION');
  console.log('===========================================================');

  const connStr = getPostgresConnectionString();
  if (!connStr) {
    console.error('❌ No PostgreSQL connection string found.');
    console.error('Set DATABASE_URL (or pull from Vercel with: npx vercel env pull .env.local) and retry.');
    process.exit(1);
  }

  const isLocal = connStr.includes('localhost') || connStr.includes('127.0.0.1');
  const pool = new Pool({
    connectionString: connStr,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });

  const client = await pool.connect();
  try {
    const schemaPath = path.resolve(__dirname, '../database/schema.pg.sql');
    const seedPath = path.resolve(__dirname, '../database/seed.pg.sql');

    console.log(`Executing PostgreSQL schema from ${path.basename(schemaPath)}...`);
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    await client.query(schemaSql);
    console.log('✅ PostgreSQL schema created/verified successfully.');

    console.log(`Executing reference seed from ${path.basename(seedPath)}...`);
    const seedSql = fs.readFileSync(seedPath, 'utf8');
    await client.query(seedSql);
    console.log('✅ 16 Initial Bengaluru & Mysuru hospitals verified.');

    await seedOwnerHospitalFees(true);

    const { rows } = await client.query('SELECT city, COUNT(*)::int AS count FROM hospitals GROUP BY city ORDER BY city');
    console.log('\nHospitals in Neon PostgreSQL:');
    rows.forEach((r) => console.log(`  - ${r.city}: ${r.count} hospitals`));

    console.log('\n✅ Neon PostgreSQL setup complete.');
  } finally {
    client.release();
    await pool.end();
  }
}

setupPostgres().catch((err) => {
  console.error('❌ PostgreSQL setup failed:', err.message);
  process.exit(1);
});
