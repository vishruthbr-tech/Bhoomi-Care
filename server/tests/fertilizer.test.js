process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_fertilizer_suite';
process.env.JWT_EXPIRES_IN = '1d';

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const EmbeddedPostgres = require('embedded-postgres').default;

async function runFertilizerTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-soil-fert-'));
  const testPort = 5442;
  process.env.DB_HOST = 'localhost';
  process.env.DB_PORT = String(testPort);
  process.env.DB_NAME = 'smart_soil_fert_test';
  process.env.DB_USER = 'postgres';
  process.env.DB_PASSWORD = 'postgres';

  const pgServer = new EmbeddedPostgres({
    databaseDir: tmpDir,
    user: 'postgres',
    password: 'postgres',
    port: testPort,
    persistent: false,
  });

  await pgServer.initialise();
  await pgServer.start();
  await pgServer.createDatabase('smart_soil_fert_test');

  const { pool } = require('../src/config/db');
  const app = require('../src/app');

  const schemaSql = fs.readFileSync(path.join(__dirname, '../database/schema.sql'), 'utf8');
  const seedSql = fs.readFileSync(path.join(__dirname, '../database/seed.sql'), 'utf8');
  await pool.query(schemaSql);
  await pool.query(seedSql);

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  async function request(endpoint, { method = 'GET', token, body } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json();
    return { status: res.status, body: json };
  }

  async function loginAs(identifier) {
    const res = await request('/auth/login', {
      method: 'POST',
      body: { identifier, password: 'Password@123' },
    });
    assert.strictEqual(res.status, 200, `Login failed for ${identifier}`);
    return res.body.data.token;
  }

  try {
    const rameshToken = await loginAs('ramesh.farmer@smartsoil.org');
    const sunitaToken = await loginAs('sunita.farmer@smartsoil.org');
    const labToken = await loginAs('contact@greenleaflab.org');

    const rameshDash = await request('/farmer/dashboard', { token: rameshToken });
    const rameshFarmId = rameshDash.body.data.farms[0].id;
    const rameshReportId = rameshDash.body.data.recentReports[0].id;

    console.log('1. Testing source-documented guidelines & mathematical calculations...');
    const guideRes = await request('/fertilizer/guidelines');
    assert.strictEqual(guideRes.status, 200);
    assert(guideRes.body.data.crops.some((c) => c.cropName === 'Wheat'));
    assert.strictEqual(guideRes.body.data.units.length, 3);

    const calcRes = await request('/fertilizer/calculate', {
      method: 'POST',
      token: rameshToken,
      body: {
        cropName: 'Wheat',
        areaValue: 2,
        areaUnit: 'hectares',
        nitrogen: 200, // low -> 1.25x (150 kg/ha -> 300 kg)
        phosphorus: 15, // optimal -> 1.0x (60 kg/ha -> 120 kg)
        potassium: 300, // high -> 0.75x (30 kg/ha -> 60 kg)
      },
    });
    assert.strictEqual(calcRes.status, 200);
    const { laboratoryMeasurements, calculatedGuidance, verificationDisclaimer } = calcRes.body.data;
    assert.strictEqual(laboratoryMeasurements.ratings.nitrogen, 'low');
    assert.strictEqual(laboratoryMeasurements.ratings.phosphorus, 'optimal');
    assert.strictEqual(laboratoryMeasurements.ratings.potassium, 'high');
    assert.strictEqual(calculatedGuidance.areaHectares, 2);
    assert.strictEqual(calculatedGuidance.nutrientRequirements.nitrogen.totalKg, 300);
    assert.strictEqual(calculatedGuidance.nutrientRequirements.phosphorusP2O5.totalKg, 120);
    assert.strictEqual(calculatedGuidance.nutrientRequirements.potassiumK2O.totalKg, 60);
    assert.strictEqual(calculatedGuidance.fertilizerOptions.nitrogen[0].requiredProductKg, 652.17);
    assert.strictEqual(calculatedGuidance.fertilizerOptions.potassium[0].requiredProductKg, 100);
    assert(calculatedGuidance.calculationSteps.length >= 5);
    assert(verificationDisclaimer.includes('Krishi Vigyan Kendra'));

    // Test acres conversion
    const acresCalc = await request('/fertilizer/calculate', {
      method: 'POST',
      token: rameshToken,
      body: {
        cropName: 'Wheat',
        areaValue: 1,
        areaUnit: 'acres',
        nitrogen: 300,
        phosphorus: 15,
        potassium: 150,
      },
    });
    assert.strictEqual(acresCalc.status, 200);
    assert.strictEqual(acresCalc.body.data.calculatedGuidance.areaHectares, 0.4);
    console.log('   PASS: Guidelines, NPK adjustments, unit conversions, and explanations verified.');

    console.log('2. Testing retrieval of verified soil test results from PostgreSQL...');
    const reportCalc = await request('/fertilizer/calculate', {
      method: 'POST',
      token: rameshToken,
      body: {
        farmId: rameshFarmId,
        reportId: rameshReportId,
        cropName: 'Wheat',
        areaValue: 4.5,
        areaUnit: 'acres',
      },
    });
    assert.strictEqual(reportCalc.status, 200);
    assert.strictEqual(Number(reportCalc.body.data.laboratoryMeasurements.nitrogenKgHa), 210);
    assert.strictEqual(Number(reportCalc.body.data.laboratoryMeasurements.phosphorusKgHa), 22.5);
    assert.strictEqual(Number(reportCalc.body.data.laboratoryMeasurements.potassiumKgHa), 185);

    // Cross-farmer report retrieval blocked
    const sunitaReportCalc = await request('/fertilizer/calculate', {
      method: 'POST',
      token: sunitaToken,
      body: {
        reportId: rameshReportId,
        cropName: 'Wheat',
        areaValue: 3,
        areaUnit: 'acres',
      },
    });
    assert.strictEqual(sunitaReportCalc.status, 404);
    console.log('   PASS: Verified soil report retrieval and cross-farmer isolation verified.');

    console.log('3. Testing calculation history CRUD & permissions...');
    const saveRes = await request('/fertilizer/history', {
      method: 'POST',
      token: rameshToken,
      body: {
        farmId: rameshFarmId,
        reportId: rameshReportId,
        laboratoryMeasurements: reportCalc.body.data.laboratoryMeasurements,
        calculatedGuidance: reportCalc.body.data.calculatedGuidance,
        verificationDisclaimer: reportCalc.body.data.verificationDisclaimer,
      },
    });
    assert.strictEqual(saveRes.status, 201);
    const calcId = saveRes.body.data.calculation.id;

    const listRes = await request('/fertilizer/history', { token: rameshToken });
    assert.strictEqual(listRes.status, 200);
    assert.strictEqual(listRes.body.data.history.length, 1);

    const sunitaDelete = await request(`/fertilizer/history/${calcId}`, {
      method: 'DELETE',
      token: sunitaToken,
    });
    assert.strictEqual(sunitaDelete.status, 404);

    const labBlocked = await request('/fertilizer/history', { token: labToken });
    assert.strictEqual(labBlocked.status, 403);

    const rameshDelete = await request(`/fertilizer/history/${calcId}`, {
      method: 'DELETE',
      token: rameshToken,
    });
    assert.strictEqual(rameshDelete.status, 200);
    console.log('   PASS: History save, list, delete, and RBAC/ownership isolation verified.');

    console.log('\nAll Smart Fertilizer Calculator tests passed!');
  } finally {
    server.close();
    await pool.end();
    await pgServer.stop();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runFertilizerTests().catch((err) => {
  console.error('Fertilizer test suite failed:', err);
  process.exit(1);
});
