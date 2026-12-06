/**
 * MediWise Healthcare Platform
 * Unified Serverless Database Layer (Neon PostgreSQL Primary + Local MySQL Migration Fallback)
 * Module: Phase 2 / Vercel Serverless Database Layer
 */

const path = require('path');
const fs = require('fs');

// Load .env.local (Vercel CLI pulled) and backend/.env (local dev) cleanly under both Node & Next.js bundles
try {
  const dotenv = require('dotenv');
  const candidates = [
    path.resolve(process.cwd(), '.env.local'),
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), 'backend/.env'),
    path.resolve(__dirname, '../../.env.local'),
    path.resolve(__dirname, '../../.env'),
    path.resolve(__dirname, '../.env'),
  ];
  for (const envPath of candidates) {
    if (fs.existsSync(envPath)) dotenv.config({ path: envPath, quiet: true });
  }
} catch (_) {
  // Next.js / Vercel injects env automatically
}

function getPostgresConnectionString() {
  const candidates = [
    process.env.DATABASE_URL_POOLED,
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.POSTGRES_PRISMA_URL,
  ];

  for (const val of candidates) {
    if (val && typeof val === 'string') {
      const trimmed = val.trim();
      if (
        trimmed &&
        !trimmed.includes('your_') &&
        !trimmed.includes('USER:PASSWORD@') &&
        (trimmed.startsWith('postgres://') || trimmed.startsWith('postgresql://'))
      ) {
        return trimmed;
      }
    }
  }
  return null;
}

function isPostgres() {
  if (process.env.DB_CLIENT === 'postgres') return true;
  if (process.env.DB_CLIENT === 'mysql') return false;
  return Boolean(getPostgresConnectionString());
}

const dbConfig = {
  client: isPostgres() ? 'postgresql' : 'mysql',
  host: process.env.DB_HOST || process.env.MYSQLHOST || 'localhost',
  port: parseInt(process.env.DB_PORT || process.env.MYSQLPORT || '3306', 10),
  user: process.env.DB_USER || process.env.MYSQLUSER || 'root',
  password: process.env.DB_PASSWORD || process.env.MYSQLPASSWORD || '',
  database: process.env.DB_NAME || process.env.MYSQLDATABASE || 'mediwise_db',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  waitForConnections: true,
  connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10),
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  dateStrings: true,
};

let _pgPool = null;
let _mysqlPool = null;
let _pgParsersConfigured = false;

/**
 * Converts MySQL-style '?' placeholders (outside string literals) to PostgreSQL '$1, $2, ...'
 * and appends 'RETURNING id' for INSERT statements when needed so rows.insertId matches mysql2.
 */
function adaptSqlForPostgres(rawSql) {
  let out = '';
  let paramIndex = 1;
  let inSingleQuote = false;

  for (let i = 0; i < rawSql.length; i++) {
    const ch = rawSql[i];
    if (ch === "'") {
      if (inSingleQuote && rawSql[i + 1] === "'") {
        out += "''";
        i++;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      out += ch;
      continue;
    }
    if (!inSingleQuote && ch === '?') {
      out += `$${paramIndex++}`;
    } else {
      out += ch;
    }
  }

  let sql = out.replace(/\bCURDATE\s*\(\s*\)/gi, 'CURRENT_DATE');

  // Auto-append RETURNING id on single INSERT statements without RETURNING
  const trimmed = sql.trim().replace(/;+$/, '');
  const isInsert = /^\s*INSERT\s+INTO\s+/i.test(trimmed);
  const hasReturning = /\bRETURNING\b/i.test(trimmed);
  if (isInsert && !hasReturning) {
    sql = `${trimmed} RETURNING id`;
  }

  return sql;
}

function getPgPool() {
  if (_pgPool) return _pgPool;

  const connStr = getPostgresConnectionString();
  if (!connStr) {
    throw new Error(
      'PostgreSQL connection string missing. Connect Neon PostgreSQL in Vercel Marketplace or set DATABASE_URL.'
    );
  }

  const { Pool, types } = require('pg');
  if (!_pgParsersConfigured) {
    // Keep DATE strictly as 'YYYY-MM-DD' string to prevent timezone shifts
    types.setTypeParser(1082, (val) => val);
    // Parse NUMERIC / DECIMAL cleanly as JS numbers
    types.setTypeParser(1700, (val) => (val === null ? null : parseFloat(val)));
    _pgParsersConfigured = true;
  }

  const isLocal = connStr.includes('localhost') || connStr.includes('127.0.0.1');
  _pgPool = new Pool({
    connectionString: connStr,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
    max: parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10),
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });

  try {
    const { attachDatabasePool } = require('@vercel/functions');
    attachDatabasePool(_pgPool);
  } catch (_) {
    // Outside Vercel runtime (e.g. local CLI scripts)
  }

  return _pgPool;
}

function getMysqlPool() {
  if (_mysqlPool) return _mysqlPool;
  const mysql = require('mysql2/promise');
  _mysqlPool = mysql.createPool({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbConfig.database,
    ssl: dbConfig.ssl,
    waitForConnections: true,
    connectionLimit: dbConfig.connectionLimit,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    dateStrings: true,
  });
  return _mysqlPool;
}

function formatPgResult(pgRes) {
  const rows = Array.isArray(pgRes.rows) ? pgRes.rows : [];
  // Mirror mysql2 metadata properties expected by existing controllers
  rows.insertId = pgRes.rows?.[0]?.id ?? null;
  rows.affectedRows = typeof pgRes.rowCount === 'number' ? pgRes.rowCount : rows.length;
  return [rows, pgRes.fields || []];
}

function wrapPgClient(client) {
  return {
    async query(sql, params = []) {
      const adapted = adaptSqlForPostgres(sql);
      const res = await client.query(adapted, params);
      return formatPgResult(res);
    },
    async execute(sql, params = []) {
      return this.query(sql, params);
    },
    async beginTransaction() {
      await client.query('BEGIN');
    },
    async commit() {
      await client.query('COMMIT');
    },
    async rollback() {
      await client.query('ROLLBACK');
    },
    release() {
      client.release();
    },
  };
}

/**
 * Pool proxy supporting both Neon PostgreSQL and local MySQL seamlessly
 * without instantiating a live connection at build/import time.
 */
const pool = {
  async query(sql, params = []) {
    return query(sql, params);
  },
  async execute(sql, params = []) {
    return query(sql, params);
  },
  async getConnection() {
    if (isPostgres()) {
      const client = await getPgPool().connect();
      return wrapPgClient(client);
    }
    return getMysqlPool().getConnection();
  },
  async end() {
    if (_pgPool) {
      const p = _pgPool;
      _pgPool = null;
      await p.end();
    }
    if (_mysqlPool) {
      const m = _mysqlPool;
      _mysqlPool = null;
      await m.end();
    }
  },
};

/**
 * Executes a parameterized SQL query using the active serverless pool
 * @param {string} sql - Parameterized SQL query string
 * @param {Array} params - Array of parameters to bind safely
 * @returns {Promise<[Array, Array]>} - Returns [rows, fields]
 */
async function query(sql, params = []) {
  if (isPostgres()) {
    const adapted = adaptSqlForPostgres(sql);
    const res = await getPgPool().query(adapted, params);
    return formatPgResult(res);
  }

  if (process.env.VERCEL === '1') {
    throw new Error(
      'DATABASE_URL (Neon PostgreSQL) is required in Vercel deployment. Please connect Neon PostgreSQL in Vercel Marketplace.'
    );
  }

  return getMysqlPool().execute(sql, params);
}

/**
 * Diagnostic function to test active database connectivity
 */
async function testConnection() {
  const usingPg = isPostgres();
  try {
    if (usingPg) {
      const [rows] = await query('SELECT 1 + 1 AS solution, version() AS version, current_database() AS db_name');
      return {
        success: true,
        dialect: 'postgresql',
        message: 'Successfully connected to Neon PostgreSQL pool.',
        database: rows[0]?.db_name || 'neondb',
        serverVersion: (rows[0]?.version || 'PostgreSQL').split(' ').slice(0, 2).join(' '),
      };
    }

    if (process.env.VERCEL === '1') {
      return {
        success: false,
        dialect: 'postgresql',
        message: 'DATABASE_URL is not configured on Vercel yet. Connect Neon PostgreSQL via Vercel Marketplace.',
      };
    }

    const connection = await getMysqlPool().getConnection();
    const [result] = await connection.query('SELECT 1 + 1 AS solution, VERSION() AS version');
    connection.release();
    return {
      success: true,
      dialect: 'mysql',
      message: 'Successfully connected to local MySQL pool.',
      database: dbConfig.database,
      host: dbConfig.host,
      port: dbConfig.port,
      serverVersion: result[0]?.version || 'Unknown',
    };
  } catch (error) {
    return {
      success: false,
      dialect: usingPg ? 'postgresql' : 'mysql',
      message: error.message,
      code: error.code,
      remedy: usingPg
        ? 'Check DATABASE_URL / POSTGRES_URL in Vercel Environment Variables or .env.local and verify Neon database status.'
        : getMysqlTroubleshootingTip(error),
    };
  }
}

function getMysqlTroubleshootingTip(error) {
  if (error.code === 'ECONNREFUSED') {
    return `MySQL service is not running on ${dbConfig.host}:${dbConfig.port}. Connect Neon via DATABASE_URL or start local MySQL.`;
  }
  if (error.code === 'ER_ACCESS_DENIED_ERROR') {
    return 'Invalid MySQL credentials in backend/.env.';
  }
  return 'Configure DATABASE_URL for Neon PostgreSQL or check local DB parameters.';
}

module.exports = {
  pool,
  query,
  testConnection,
  dbConfig,
  isPostgres,
  getPostgresConnectionString,
  adaptSqlForPostgres,
};
