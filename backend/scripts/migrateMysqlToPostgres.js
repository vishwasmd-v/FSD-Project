/**
 * MediWise Healthcare Platform
 * Safe Non-Destructive MySQL -> Neon PostgreSQL Data Migration Script
 *
 * Preserves all existing IDs, hashed passwords, family members, hospitals,
 * services, treatment estimates, reviews, appointments, prescriptions,
 * medical reports, analyses, and SMS reminder notifications.
 *
 * Supports migrating directly from a live MySQL source (local or Railway URL)
 * OR from a JSON backup exported in backend/database/backups/*.json:
 *
 *   node backend/scripts/migrateMysqlToPostgres.js
 *   node backend/scripts/migrateMysqlToPostgres.js --from-backup backend/database/backups/mysql_backup_....json
 *   SOURCE_MYSQL_URL="mysql://..." DATABASE_URL="postgres://..." node backend/scripts/migrateMysqlToPostgres.js
 */

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const { getPostgresConnectionString } = require('../config/db');

const MIGRATION_TABLES = [
  'users',
  'family_members',
  'hospitals',
  'hospital_services',
  'treatment_estimates',
  'hospital_reviews',
  'appointments',
  'prescriptions',
  'prescription_medications',
  'medical_reports',
  'report_analyses',
  'notifications',
];

async function readSourceFromMysql() {
  const mysql = require('mysql2/promise');
  const sourceUrl = process.env.SOURCE_MYSQL_URL || process.env.MYSQL_URL || process.env.MYSQL_PUBLIC_URL;
  const conn = sourceUrl
    ? await mysql.createConnection(sourceUrl)
    : await mysql.createConnection({
        host: process.env.SOURCE_MYSQL_HOST || process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.SOURCE_MYSQL_PORT || process.env.DB_PORT || '3306', 10),
        user: process.env.SOURCE_MYSQL_USER || process.env.DB_USER || 'root',
        password: process.env.SOURCE_MYSQL_PASSWORD ?? process.env.DB_PASSWORD ?? '',
        database: process.env.SOURCE_MYSQL_DATABASE || process.env.DB_NAME || 'mediwise_db',
        dateStrings: true,
      });

  const data = {};
  try {
    for (const table of MIGRATION_TABLES) {
      const [rows] = await conn.query(`SELECT * FROM \`${table}\` ORDER BY id ASC`);
      data[table] = rows;
    }
  } finally {
    await conn.end();
  }
  return data;
}

function readSourceFromBackup(backupPath) {
  const abs = path.isAbsolute(backupPath) ? backupPath : path.resolve(process.cwd(), backupPath);
  const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
  const data = {};
  for (const table of MIGRATION_TABLES) {
    data[table] = raw.tables?.[table]?.rows || [];
  }
  return data;
}

function toBool(v, fallback = false) {
  if (v === null || v === undefined) return fallback;
  if (typeof v === 'boolean') return v;
  return v === 1 || v === '1' || v === true || String(v).toLowerCase() === 'true';
}

function toJsonParam(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string') return v;
  return JSON.stringify(v);
}

async function upsertRow(client, table, row) {
  switch (table) {
    case 'users':
      await client.query(
        `INSERT INTO users (id, full_name, email, email_verified, phone, phone_verified, sms_consent, sms_consent_at, password_hash, role, is_active, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,COALESCE($12, NOW()),COALESCE($13, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [
          row.id,
          row.full_name,
          row.email,
          toBool(row.email_verified, true),
          row.phone || null,
          toBool(row.phone_verified, false),
          toBool(row.sms_consent, false),
          row.sms_consent_at || null,
          row.password_hash,
          row.role || 'citizen',
          toBool(row.is_active, true),
          row.created_at || null,
          row.updated_at || null,
        ]
      );
      break;

    case 'family_members':
      await client.query(
        `INSERT INTO family_members (id, user_id, full_name, relationship, date_of_birth, gender, blood_group, chronic_conditions, allergies, emergency_contact, is_elderly, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,COALESCE($12, NOW()),COALESCE($13, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [
          row.id,
          row.user_id,
          row.full_name,
          row.relationship,
          row.date_of_birth ? String(row.date_of_birth).slice(0, 10) : null,
          row.gender || 'Other',
          row.blood_group || null,
          row.chronic_conditions || null,
          row.allergies || null,
          row.emergency_contact || null,
          toBool(row.is_elderly, false),
          row.created_at || null,
          row.updated_at || null,
        ]
      );
      break;

    case 'hospitals':
      await client.query(
        `INSERT INTO hospitals (id, name, city, locality, address, contact_number, emergency_number, website, google_place_id, latitude, longitude, rating, review_count, rating_source, verification_status, data_source, last_verified_date, cashless_insurance_available, emergency_24x7, icu_beds_count, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,COALESCE($21, NOW()),COALESCE($22, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [
          row.id,
          row.name,
          row.city,
          row.locality,
          row.address || null,
          row.contact_number || null,
          row.emergency_number || null,
          row.website || null,
          row.google_place_id || null,
          row.latitude ?? null,
          row.longitude ?? null,
          row.rating ?? null,
          row.review_count || 0,
          row.rating_source || null,
          row.verification_status || 'pending',
          row.data_source || 'owner_reference',
          row.last_verified_date ? String(row.last_verified_date).slice(0, 10) : null,
          toBool(row.cashless_insurance_available, false),
          toBool(row.emergency_24x7, false),
          row.icu_beds_count || 0,
          row.created_at || null,
          row.updated_at || null,
        ]
      );
      break;

    case 'hospital_services':
      await client.query(
        `INSERT INTO hospital_services (id, hospital_id, specialty_name, service_description, is_available, created_at)
         VALUES ($1,$2,$3,$4,$5,COALESCE($6, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [
          row.id,
          row.hospital_id,
          row.specialty_name,
          row.service_description || null,
          toBool(row.is_available, true),
          row.created_at || null,
        ]
      );
      break;

    case 'treatment_estimates':
      await client.query(
        `INSERT INTO treatment_estimates (id, hospital_id, treatment_name, min_cost, max_cost, currency, price_source, verification_status, last_verified_date, validity_expiry_date, notes, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,COALESCE($12, NOW()),COALESCE($13, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [
          row.id,
          row.hospital_id,
          row.treatment_name,
          row.min_cost ?? null,
          row.max_cost ?? null,
          row.currency || 'INR',
          row.price_source || 'Price not available – Contact hospital',
          row.verification_status || 'pending',
          row.last_verified_date ? String(row.last_verified_date).slice(0, 10) : null,
          row.validity_expiry_date ? String(row.validity_expiry_date).slice(0, 10) : null,
          row.notes || null,
          row.created_at || null,
          row.updated_at || null,
        ]
      );
      break;

    case 'hospital_reviews':
      await client.query(
        `INSERT INTO hospital_reviews (id, hospital_id, author_name, rating, comment, review_source, review_date, is_verified, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,COALESCE($9, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [
          row.id,
          row.hospital_id,
          row.author_name,
          row.rating,
          row.comment || null,
          row.review_source || 'Google Places Verified',
          row.review_date ? String(row.review_date).slice(0, 10) : null,
          toBool(row.is_verified, false),
          row.created_at || null,
        ]
      );
      break;

    case 'appointments':
      await client.query(
        `INSERT INTO appointments (id, user_id, member_id, hospital_id, doctor_name, specialty, appointment_date, time_slot, status, reason_for_visit, notes, reminder_enabled, reminder_frequency, sms_consent, patient_mobile, caregiver_assisted, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,COALESCE($17, NOW()),COALESCE($18, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [
          row.id,
          row.user_id,
          row.member_id,
          row.hospital_id,
          row.doctor_name,
          row.specialty,
          String(row.appointment_date).slice(0, 10),
          row.time_slot,
          row.status || 'Upcoming',
          row.reason_for_visit || null,
          row.notes || null,
          toBool(row.reminder_enabled, true),
          row.reminder_frequency || 'Both',
          toBool(row.sms_consent, false),
          row.patient_mobile || null,
          toBool(row.caregiver_assisted, false),
          row.created_at || null,
          row.updated_at || null,
        ]
      );
      break;

    case 'prescriptions':
      await client.query(
        `INSERT INTO prescriptions (id, user_id, member_id, hospital_id, doctor_name, diagnosis, prescription_date, follow_up_date, notes, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,COALESCE($10, NOW()),COALESCE($11, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [
          row.id,
          row.user_id,
          row.member_id,
          row.hospital_id || null,
          row.doctor_name,
          row.diagnosis,
          String(row.prescription_date).slice(0, 10),
          row.follow_up_date ? String(row.follow_up_date).slice(0, 10) : null,
          row.notes || null,
          row.created_at || null,
          row.updated_at || null,
        ]
      );
      break;

    case 'prescription_medications':
      await client.query(
        `INSERT INTO prescription_medications (id, prescription_id, medicine_name, dosage, frequency, timing, duration, instructions, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,COALESCE($9, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [
          row.id,
          row.prescription_id,
          row.medicine_name,
          row.dosage,
          row.frequency,
          row.timing || 'After Meals',
          row.duration,
          row.instructions || null,
          row.created_at || null,
        ]
      );
      break;

    case 'medical_reports':
      await client.query(
        `INSERT INTO medical_reports (id, user_id, member_id, file_name, file_path, storage_provider, file_type, file_size_bytes, report_type, extracted_text, ocr_status, ai_status, user_consent, uploaded_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,COALESCE($14, NOW()),COALESCE($15, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [
          row.id,
          row.user_id,
          row.member_id,
          row.file_name,
          row.file_path,
          row.storage_provider || (String(row.file_path).startsWith('http') ? 'vercel_blob' : 'legacy_local'),
          row.file_type,
          row.file_size_bytes,
          row.report_type,
          row.extracted_text || null,
          row.ocr_status || 'pending',
          row.ai_status || 'pending',
          toBool(row.user_consent, false),
          row.uploaded_at || null,
          row.updated_at || null,
        ]
      );
      break;

    case 'report_analyses':
      await client.query(
        `INSERT INTO report_analyses (id, report_id, overall_health_summary, risk_assessment, extracted_biomarkers, nutritional_deficiencies, recommended_specialist, suggested_doctor_questions, actionable_next_steps, educational_disclaimer, gemini_model_used, analyzed_at)
         VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7,$8::jsonb,$9::jsonb,$10,$11,COALESCE($12, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [
          row.id,
          row.report_id,
          row.overall_health_summary || null,
          row.risk_assessment || 'Low Risk',
          toJsonParam(row.extracted_biomarkers),
          toJsonParam(row.nutritional_deficiencies),
          row.recommended_specialist || null,
          toJsonParam(row.suggested_doctor_questions),
          toJsonParam(row.actionable_next_steps),
          row.educational_disclaimer,
          row.gemini_model_used || null,
          row.analyzed_at || null,
        ]
      );
      break;

    case 'notifications':
      await client.query(
        `INSERT INTO notifications (id, user_id, appointment_id, notification_type, channel, recipient_phone, scheduled_time, status, message, provider, provider_message_id, dlt_template_id, attempts, last_error, sent_at, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,COALESCE($16, NOW()),COALESCE($17, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [
          row.id,
          row.user_id,
          row.appointment_id || null,
          row.notification_type || '24_hour_reminder',
          row.channel || 'sms',
          row.recipient_phone || null,
          row.scheduled_time,
          row.status || 'pending',
          row.message,
          row.provider || 'MSG91',
          row.provider_message_id || null,
          row.dlt_template_id || null,
          row.attempts || 0,
          row.last_error || null,
          row.sent_at || null,
          row.created_at || null,
          row.updated_at || null,
        ]
      );
      break;
  }
}

async function migrate() {
  console.log('===========================================================');
  console.log('  MEDIWISE: MYSQL TO NEON POSTGRESQL MIGRATION');
  console.log('===========================================================');

  const pgUrl = getPostgresConnectionString();
  if (!pgUrl) {
    console.error('❌ Target Neon DATABASE_URL / POSTGRES_URL is not configured.');
    console.error('Connect Neon via Vercel Marketplace and pull env vars with `npx vercel env pull .env.local` before migrating.');
    process.exit(1);
  }

  const backupFlagIdx = process.argv.indexOf('--from-backup');
  const sourceData =
    backupFlagIdx !== -1 && process.argv[backupFlagIdx + 1]
      ? readSourceFromBackup(process.argv[backupFlagIdx + 1])
      : await readSourceFromMysql();

  const isLocal = pgUrl.includes('localhost') || pgUrl.includes('127.0.0.1');
  const pgPool = new Pool({
    connectionString: pgUrl,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });
  const client = await pgPool.connect();

  try {
    const schemaSql = fs.readFileSync(path.resolve(__dirname, '../database/schema.pg.sql'), 'utf8');
    await client.query(schemaSql);
    console.log('✅ PostgreSQL schema verified on target Neon database.');

    await client.query('BEGIN');
    for (const table of MIGRATION_TABLES) {
      const rows = sourceData[table] || [];
      for (const row of rows) {
        await upsertRow(client, table, row);
      }
      // Re-synchronize PostgreSQL identity sequence after explicit ID inserts
      await client.query(
        `SELECT setval(
          pg_get_serial_sequence($1, 'id'),
          COALESCE((SELECT MAX(id) FROM ${table}), 1),
          (SELECT COUNT(*) > 0 FROM ${table})
        )`,
        [table]
      );
      console.log(`  ↳ Migrated ${table}: ${rows.length} source record(s)`);
    }
    await client.query('COMMIT');

    console.log('\n--- Post-Migration Record Validation ---');
    let mismatch = false;
    for (const table of MIGRATION_TABLES) {
      const srcCount = (sourceData[table] || []).length;
      const { rows } = await client.query(`SELECT COUNT(*)::int AS cnt FROM ${table}`);
      const dstCount = rows[0].cnt;
      const ok = dstCount >= srcCount;
      if (!ok) mismatch = true;
      console.log(`  ${ok ? '✅' : '❌'} ${table}: source=${srcCount}, neon=${dstCount}`);
    }

    if (mismatch) {
      throw new Error('Validation mismatch detected between source MySQL and Neon PostgreSQL.');
    }
    console.log('\n✅ Migration & validation succeeded cleanly without resetting existing data.');
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (_) {}
    console.error('❌ Migration failed:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pgPool.end();
  }
}

migrate();
