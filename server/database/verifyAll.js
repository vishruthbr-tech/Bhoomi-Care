require('dotenv').config();
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { Pool } = require('pg');
const EmbeddedPostgres = require('embedded-postgres').default;

async function verifyAll() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-soil-pg-'));
  const pgServer = new EmbeddedPostgres({
    databaseDir: tmpDir,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    port: Number(process.env.DB_PORT) || 5432,
    persistent: false,
  });

  await pgServer.initialise();
  await pgServer.start();

  try {
    await pgServer.createDatabase(process.env.DB_NAME || 'smart_soil_dev');

    const pool = new Pool({
      host: 'localhost',
      port: Number(process.env.DB_PORT) || 5432,
      database: process.env.DB_NAME || 'smart_soil_dev',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
    });

    const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    const seedSql = fs.readFileSync(path.join(__dirname, 'seed.sql'), 'utf8');

    const client = await pool.connect();
    try {
      // Apply schema + seed twice to verify idempotency (no duplicate tables/rows)
      await client.query(schemaSql);
      await client.query(seedSql);
      await client.query(schemaSql);
      await client.query(seedSql);
      console.log('1. Schema and seed scripts applied twice (idempotency verified).');

      // Verify all 12 tables and seeded row counts
      const tables = [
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
      for (const tbl of tables) {
        const res = await client.query(`SELECT COUNT(*)::int AS cnt FROM ${tbl}`);
        assert(res.rows[0].cnt >= 1, `Expected seeded rows in ${tbl}`);
        console.log(`   - ${tbl}: ${res.rows[0].cnt} row(s)`);
      }

      // CRUD + Validation test
      await client.query('BEGIN');
      const farmerRes = await client.query(
        `SELECT f.id FROM farmers f JOIN users u ON f.user_id = u.id WHERE u.email = $1`,
        ['ramesh.farmer@smartsoil.org']
      );
      const farmerId = farmerRes.rows[0].id;

      // CREATE
      const ins = await client.query(
        `INSERT INTO farms (farmer_id, farm_name, area_acres, district, state, soil_type, irrigation_type)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, farm_name`,
        [farmerId, 'CRUD Verification Plot', 2.5, 'Anand', 'Gujarat', 'Loamy', 'Drip']
      );
      const farmId = ins.rows[0].id;
      assert.strictEqual(ins.rows[0].farm_name, 'CRUD Verification Plot');

      // READ
      const rd = await client.query('SELECT * FROM farms WHERE id = $1', [farmId]);
      assert.strictEqual(rd.rows.length, 1);

      // UPDATE
      const upd = await client.query(
        'UPDATE farms SET area_acres = $1 WHERE id = $2 RETURNING area_acres',
        [4.0, farmId]
      );
      assert.strictEqual(Number(upd.rows[0].area_acres), 4.0);

      // DELETE
      const del = await client.query('DELETE FROM farms WHERE id = $1 RETURNING id', [farmId]);
      assert.strictEqual(del.rows.length, 1);

      // CHECK constraint test (out-of-range pH)
      await client.query('SAVEPOINT sp_ph');
      let phRejected = false;
      try {
        await client.query(
          `INSERT INTO soil_results (sample_id, ph, ec, organic_carbon, nitrogen, phosphorus, potassium)
           VALUES (1, 18.5, 0.5, 0.5, 200, 20, 150)`
        );
      } catch (_e) {
        phRejected = true;
        await client.query('ROLLBACK TO SAVEPOINT sp_ph');
      }
      assert(phRejected, 'Expected CHECK constraint to reject pH = 18.5');

      await client.query('ROLLBACK');
      console.log('2. CRUD (Create, Read, Update, Delete) and CHECK constraint tests passed!');
    } finally {
      client.release();
      await pool.end();
    }
  } finally {
    await pgServer.stop();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

verifyAll().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});

