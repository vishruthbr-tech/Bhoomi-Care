require('dotenv').config();
const assert = require('assert');
const { pool } = require('../src/config/db');

async function runCrudTests() {
  const client = await pool.connect();
  try {
    console.log('1. Testing PostgreSQL connectivity...');
    const ping = await client.query('SELECT NOW() AS now');
    assert(ping.rows[0].now, 'Expected valid DB timestamp');

    console.log('2. Verifying all 12 required tables exist...');
    const expectedTables = [
      'users',
      'farmers',
      'farms',
      'laboratories',
      'appointments',
      'soil_samples',
      'soil_results',
      'soil_reports',
      'crop_recommendations',
      'fertilizer_guidelines',
      'notifications',
      'audit_logs',
    ];
    const tblRes = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`
    );
    const existing = tblRes.rows.map((r) => r.table_name);
    for (const table of expectedTables) {
      assert(existing.includes(table), `Missing table: ${table}`);
    }
    console.log(`   Verified ${expectedTables.length} tables.`);

    console.log('3. Testing CRUD operations inside a safe transaction...');
    await client.query('BEGIN');

    // Find seeded farmer
    const farmerRes = await client.query(
      `SELECT f.id FROM farmers f JOIN users u ON f.user_id = u.id WHERE u.email = $1`,
      ['ramesh.farmer@smartsoil.org']
    );
    assert(farmerRes.rows.length === 1, 'Seeded farmer not found');
    const farmerId = farmerRes.rows[0].id;

    // CREATE
    const insertRes = await client.query(
      `INSERT INTO farms (farmer_id, farm_name, area_acres, district, state, soil_type, irrigation_type)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, farm_name, area_acres`,
      [farmerId, 'CRUD Test Plot', 2.25, 'Anand', 'Gujarat', 'Loamy', 'Drip']
    );
    const createdFarm = insertRes.rows[0];
    assert.strictEqual(createdFarm.farm_name, 'CRUD Test Plot');
    console.log(`   CREATE passed (farm id=${createdFarm.id})`);

    // READ
    const readRes = await client.query('SELECT * FROM farms WHERE id = $1', [createdFarm.id]);
    assert.strictEqual(readRes.rows.length, 1);
    console.log('   READ passed');

    // UPDATE
    const updateRes = await client.query(
      'UPDATE farms SET area_acres = $1 WHERE id = $2 RETURNING area_acres',
      [3.5, createdFarm.id]
    );
    assert.strictEqual(Number(updateRes.rows[0].area_acres), 3.5);
    console.log('   UPDATE passed');

    // DELETE
    const deleteRes = await client.query('DELETE FROM farms WHERE id = $1 RETURNING id', [
      createdFarm.id,
    ]);
    assert.strictEqual(deleteRes.rows.length, 1);
    console.log('   DELETE passed');

    // VALIDATION CHECK (invalid role must fail)
    await client.query('SAVEPOINT sp_validation');
    let validationFailedAsExpected = false;
    try {
      await client.query(
        `INSERT INTO users (full_name, email, phone, password_hash, role)
         VALUES ('Bad Role', 'bad@smartsoil.org', '9999999999', '$2b$10$validlengthhashstring123456', 'superuser')`
      );
    } catch (_err) {
      validationFailedAsExpected = true;
      await client.query('ROLLBACK TO SAVEPOINT sp_validation');
    }
    assert(validationFailedAsExpected, 'Expected CHECK constraint to reject invalid role');
    console.log('   VALIDATION CHECK passed (invalid role rejected)');

    await client.query('ROLLBACK');
    console.log('All PostgreSQL connectivity and CRUD tests passed!');
  } finally {
    client.release();
    await pool.end();
  }
}

runCrudTests().catch((err) => {
  console.error('CRUD test failed:', err);
  process.exit(1);
});

