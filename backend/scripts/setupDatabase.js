/**
 * MediWise Healthcare Platform
 * Phase 2 Database Initialization Script
 * Executes schema.sql and seed.sql against the configured MySQL server.
 */

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

async function setupDatabase() {
  console.log('===========================================================');
  console.log('  MEDIWISE: DATABASE SCHEMA & SEED INITIALIZATION');
  console.log('===========================================================');

  const connectionConfig = {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true
  };

  let connection;
  try {
    console.log(`Connecting to MySQL server at ${connectionConfig.host}:${connectionConfig.port}...`);
    connection = await mysql.createConnection(connectionConfig);
    console.log('✅ Connected to MySQL server.');

    // 1. Execute schema.sql
    const schemaPath = path.resolve(__dirname, '../database/schema.sql');
    console.log(`Reading schema definition from ${schemaPath}...`);
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');

    console.log('Executing schema.sql...');
    await connection.query(schemaSql);
    console.log('✅ Schema tables created successfully.');

    // 2. Execute seed.sql
    const seedPath = path.resolve(__dirname, '../database/seed.sql');
    console.log(`Reading initial seed data from ${seedPath}...`);
    const seedSql = fs.readFileSync(seedPath, 'utf8');

    console.log('Executing seed.sql...');
    await connection.query(seedSql);
    console.log('✅ 16 Initial hospital reference records seeded successfully.');

    // 3. Verification count
    const [rows] = await connection.query('SELECT city, COUNT(*) as count FROM mediwise_db.hospitals GROUP BY city');
    console.log('\nVerified Hospitals in Database:');
    rows.forEach(r => console.log(`  - ${r.city}: ${r.count} hospitals`));

    console.log('\n===========================================================');
    console.log('  PHASE 2 DATABASE INITIALIZATION COMPLETE');
    console.log('===========================================================');
    await connection.end();
    process.exit(0);
  } catch (err) {
    console.error('\n❌ DATABASE SETUP FAILED:');
    console.error(`Error: ${err.message}`);
    console.error('\nIf MySQL is not currently running, please start your MySQL service (e.g., via XAMPP, MySQL Installer, or Docker) and rerun:');
    console.error('  node backend/scripts/setupDatabase.js\n');
    if (connection) await connection.end();
    process.exit(1);
  }
}

setupDatabase();
