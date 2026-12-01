const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || 'smart_soil_dev',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

/**
 * Verifies PostgreSQL connectivity without crashing the dev server
 * if the database service is not running yet.
 */
async function testConnection() {
  try {
    const result = await pool.query('SELECT NOW() AS current_time');
    return { connected: true, timestamp: result.rows[0].current_time };
  } catch (err) {
    return { connected: false, error: err.message };
  }
}

module.exports = { pool, testConnection };

