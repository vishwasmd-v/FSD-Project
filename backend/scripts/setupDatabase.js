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

  const targetDb = process.env.DB_NAME || process.env.MYSQLDATABASE || 'mediwise_db';
  const connectionConfig = {
    host: process.env.DB_HOST || process.env.MYSQLHOST || 'localhost',
    port: parseInt(process.env.DB_PORT || process.env.MYSQLPORT || '3306', 10),
    user: process.env.DB_USER || process.env.MYSQLUSER || 'root',
    password: process.env.DB_PASSWORD || process.env.MYSQLPASSWORD || '',
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
    multipleStatements: true
  };

  let connection;
  try {
    console.log(`Connecting to MySQL server at ${connectionConfig.host}:${connectionConfig.port} (DB: ${targetDb})...`);
    connection = await mysql.createConnection(connectionConfig);
    console.log('✅ Connected to MySQL server.');

    // If running on managed cloud DB (like Railway/Aiven), use the pre-created database directly
    if (targetDb !== 'mediwise_db') {
      await connection.query(`USE \`${targetDb}\``);
    }

    // 1. Execute schema.sql
    const schemaPath = path.resolve(__dirname, '../database/schema.sql');
    console.log(`Reading schema definition from ${schemaPath}...`);
    let schemaSql = fs.readFileSync(schemaPath, 'utf8');
    if (targetDb !== 'mediwise_db') {
      schemaSql = schemaSql
        .replace(/CREATE DATABASE IF NOT EXISTS mediwise_db[\s\S]*?;/i, '')
        .replace(/USE mediwise_db;/i, `USE \`${targetDb}\`;`);
    }

    console.log('Executing schema.sql...');
    await connection.query(schemaSql);
    console.log('✅ Schema tables created successfully.');

    // 2. Execute seed.sql
    const seedPath = path.resolve(__dirname, '../database/seed.sql');
    console.log(`Reading initial seed data from ${seedPath}...`);
    let seedSql = fs.readFileSync(seedPath, 'utf8');
    if (targetDb !== 'mediwise_db') {
      seedSql = seedSql.replace(/USE mediwise_db;/i, `USE \`${targetDb}\`;`);
    }

    console.log('Executing seed.sql...');
    await connection.query(seedSql);
    console.log('✅ 16 Initial hospital reference records seeded successfully.');

    // 3. Verification count
    const [rows] = await connection.query(`SELECT city, COUNT(*) as count FROM \`${targetDb}\`.hospitals GROUP BY city`);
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
