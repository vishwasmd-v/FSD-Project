/**
 * MediWise Healthcare Platform
 * MySQL Database Connection Pool Configuration
 * Module: Phase 2 Database Layer
 */

const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

// Configuration parameters supporting local .env and cloud providers (Railway/Render/Aiven)
const dbConfig = {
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
  dateStrings: true
};

// Create the connection pool
const pool = mysql.createPool(dbConfig);

/**
 * Executes a parameterized SQL query using the connection pool
 * @param {string} sql - Parameterized SQL query string
 * @param {Array} params - Array of parameters to bind safely
 * @returns {Promise<[Array, Array]>} - Returns [rows, fields]
 */
async function query(sql, params = []) {
  return pool.execute(sql, params);
}

/**
 * Diagnostic function to test MySQL database connectivity
 * @returns {Promise<{ success: boolean, message: string, serverInfo?: string }>}
 */
async function testConnection() {
  try {
    const connection = await pool.getConnection();
    const [result] = await connection.query('SELECT 1 + 1 AS solution, VERSION() as version');
    connection.release();
    return {
      success: true,
      message: 'Successfully connected to MySQL database pool.',
      database: dbConfig.database,
      host: dbConfig.host,
      port: dbConfig.port,
      serverVersion: result[0]?.version || 'Unknown'
    };
  } catch (error) {
    return {
      success: false,
      message: error.message,
      code: error.code,
      host: dbConfig.host,
      port: dbConfig.port,
      database: dbConfig.database,
      user: dbConfig.user,
      remedy: getTroubleshootingTip(error)
    };
  }
}

/**
 * Generates troubleshooting instructions based on common MySQL error codes
 */
function getTroubleshootingTip(error) {
  if (error.code === 'ECONNREFUSED') {
    return 'MySQL service is not running on ' + dbConfig.host + ':' + dbConfig.port + '. Please ensure MySQL server / XAMPP / MariaDB is started.';
  }
  if (error.code === 'ER_ACCESS_DENIED_ERROR') {
    return 'Invalid MySQL user credentials. Check DB_USER and DB_PASSWORD in backend/.env.';
  }
  if (error.code === 'ER_BAD_DB_ERROR') {
    return 'Database ' + dbConfig.database + ' does not exist. Run backend/database/schema.sql first.';
  }
  return 'Check MySQL connection parameters in backend/.env.';
}

module.exports = {
  pool,
  query,
  testConnection,
  dbConfig
};
