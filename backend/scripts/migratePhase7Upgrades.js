/**
 * MediWise Healthcare Platform
 * Idempotent MySQL Schema Migration for:
 * - User verified mobile & SMS consent columns
 * - Appointment SMS consent & patient mobile columns
 * - Notifications SMS provider, DLT template, retry & unique deduplication columns
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { pool, dbConfig } = require('../config/db');
const { seedOwnerHospitalFees } = require('./seedOwnerHospitalFees');

async function columnExists(conn, dbName, tableName, columnName) {
  const [rows] = await conn.query(
    `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [dbName, tableName, columnName]
  );
  return rows.length > 0;
}

async function indexExists(conn, dbName, tableName, indexName) {
  const [rows] = await conn.query(
    `SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [dbName, tableName, indexName]
  );
  return rows.length > 0;
}

async function runPhase7Migrations(closePool = true) {
  const dbName = dbConfig.database;
  const conn = await pool.getConnection();
  try {
    // 1. users table columns
    if (!(await columnExists(conn, dbName, 'users', 'email_verified'))) {
      await conn.query('ALTER TABLE users ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT FALSE AFTER email');
      // Preserve existing registered users so they can still log in seamlessly
      await conn.query('UPDATE users SET email_verified = TRUE');
    }
    if (!(await columnExists(conn, dbName, 'users', 'phone_verified'))) {
      await conn.query('ALTER TABLE users ADD COLUMN phone_verified BOOLEAN NOT NULL DEFAULT FALSE AFTER phone');
    }
    if (!(await columnExists(conn, dbName, 'users', 'sms_consent'))) {
      await conn.query('ALTER TABLE users ADD COLUMN sms_consent BOOLEAN NOT NULL DEFAULT FALSE AFTER phone_verified');
    }
    if (!(await columnExists(conn, dbName, 'users', 'sms_consent_at'))) {
      await conn.query('ALTER TABLE users ADD COLUMN sms_consent_at DATETIME NULL AFTER sms_consent');
    }

    // 1b. email_verifications table for OTP signup verification
    await conn.query(`
      CREATE TABLE IF NOT EXISTS email_verifications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        full_name VARCHAR(120) NOT NULL,
        email VARCHAR(160) NOT NULL UNIQUE,
        phone VARCHAR(20) NULL,
        password_hash VARCHAR(255) NOT NULL,
        otp_hash VARCHAR(128) NOT NULL,
        expires_at DATETIME NOT NULL,
        attempts INT NOT NULL DEFAULT 0,
        resend_count INT NOT NULL DEFAULT 0,
        last_sent_at DATETIME NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_email_verifications_email (email),
        INDEX idx_email_verifications_expires (expires_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 2. appointments table columns
    if (!(await columnExists(conn, dbName, 'appointments', 'sms_consent'))) {
      await conn.query('ALTER TABLE appointments ADD COLUMN sms_consent BOOLEAN NOT NULL DEFAULT FALSE AFTER reminder_frequency');
    }
    if (!(await columnExists(conn, dbName, 'appointments', 'patient_mobile'))) {
      await conn.query('ALTER TABLE appointments ADD COLUMN patient_mobile VARCHAR(20) NULL AFTER sms_consent');
    }

    // 3. notifications table columns & unique key
    if (!(await columnExists(conn, dbName, 'notifications', 'channel'))) {
      await conn.query("ALTER TABLE notifications ADD COLUMN channel ENUM('sms', 'in_app') NOT NULL DEFAULT 'sms' AFTER notification_type");
    }
    if (!(await columnExists(conn, dbName, 'notifications', 'recipient_phone'))) {
      await conn.query('ALTER TABLE notifications ADD COLUMN recipient_phone VARCHAR(20) NULL AFTER channel');
    }
    if (!(await columnExists(conn, dbName, 'notifications', 'provider'))) {
      await conn.query("ALTER TABLE notifications ADD COLUMN provider VARCHAR(50) NULL DEFAULT 'MSG91' AFTER message");
    }
    if (!(await columnExists(conn, dbName, 'notifications', 'provider_message_id'))) {
      await conn.query('ALTER TABLE notifications ADD COLUMN provider_message_id VARCHAR(150) NULL AFTER provider');
    }
    if (!(await columnExists(conn, dbName, 'notifications', 'dlt_template_id'))) {
      await conn.query('ALTER TABLE notifications ADD COLUMN dlt_template_id VARCHAR(64) NULL AFTER provider_message_id');
    }
    if (!(await columnExists(conn, dbName, 'notifications', 'attempts'))) {
      await conn.query('ALTER TABLE notifications ADD COLUMN attempts INT NOT NULL DEFAULT 0 AFTER dlt_template_id');
    }
    if (!(await columnExists(conn, dbName, 'notifications', 'last_error'))) {
      await conn.query('ALTER TABLE notifications ADD COLUMN last_error TEXT NULL AFTER attempts');
    }
    if (!(await columnExists(conn, dbName, 'notifications', 'updated_at'))) {
      await conn.query('ALTER TABLE notifications ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at');
    }

    // Expand status ENUM safely to support 'processing' and 'cancelled'
    await conn.query(
      "ALTER TABLE notifications MODIFY COLUMN status ENUM('pending', 'processing', 'sent', 'failed', 'cancelled') NOT NULL DEFAULT 'pending'"
    );

    if (!(await indexExists(conn, dbName, 'notifications', 'uk_unique_reminder'))) {
      // Remove any pre-existing duplicates before creating unique constraint
      await conn.query(
        `DELETE n1 FROM notifications n1
         INNER JOIN notifications n2
         ON n1.id < n2.id AND n1.appointment_id = n2.appointment_id AND n1.notification_type = n2.notification_type
         WHERE n1.appointment_id IS NOT NULL`
      );
      await conn.query(
        'ALTER TABLE notifications ADD UNIQUE KEY uk_unique_reminder (appointment_id, notification_type)'
      );
    }

    console.log('✅ Phase 7+ database migrations verified and up to date.');
    await seedOwnerHospitalFees(false);
  } finally {
    conn.release();
    if (closePool) {
      await pool.end();
    }
  }
}

if (require.main === module) {
  runPhase7Migrations(true)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Migration failed:', err.message);
      process.exit(1);
    });
}

module.exports = { runPhase7Migrations };
