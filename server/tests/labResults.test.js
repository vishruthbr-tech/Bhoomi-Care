process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_lab_results_suite';
process.env.JWT_EXPIRES_IN = '1d';

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const EmbeddedPostgres = require('embedded-postgres').default;

async function runLabResultsTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-soil-results-'));
  const testPort = 5438;
  process.env.DB_HOST = 'localhost';
  process.env.DB_PORT = String(testPort);
  process.env.DB_NAME = 'smart_soil_results_test';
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
  await pgServer.createDatabase('smart_soil_results_test');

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
    const greenLeafToken = await loginAs('contact@greenleaflab.org');
    const agriCareToken = await loginAs('info@agricarelab.org'); // pending lab
    const sunitaToken = await loginAs('sunita.farmer@smartsoil.org');
    const rameshToken = await loginAs('ramesh.farmer@smartsoil.org');

    const greenDash = await request('/lab/dashboard', { token: greenLeafToken });
    const sunitaAppt = greenDash.body.data.appointments.find(
      (a) => a.booking_code === 'SS-2026-0002'
    );
    assert(sunitaAppt, 'Seeded appointment SS-2026-0002 not found');

    console.log('1. Testing numerical & unit validation...');
    const badPh = await request(`/lab/appointments/${sunitaAppt.id}/results`, {
      method: 'POST',
      token: greenLeafToken,
      body: { action: 'draft', testedBy: 'Kiran Shah', ph: 15.2 },
    });
    assert.strictEqual(badPh.status, 400);

    const badEc = await request(`/lab/appointments/${sunitaAppt.id}/results`, {
      method: 'POST',
      token: greenLeafToken,
      body: { action: 'draft', testedBy: 'Kiran Shah', ec: -1 },
    });
    assert.strictEqual(badEc.status, 400);

    const badExtra = await request(`/lab/appointments/${sunitaAppt.id}/results`, {
      method: 'POST',
      token: greenLeafToken,
      body: {
        action: 'draft',
        testedBy: 'Kiran Shah',
        additionalParameters: [{ name: 'Copper', value: 1.5, unit: '' }],
      },
    });
    assert.strictEqual(badExtra.status, 400);
    console.log('   PASS: Invalid pH, negative EC, and missing unit rejected (400).');

    console.log('2. Testing incomplete draft saving & blocking unverified publish...');
    const saveDraft = await request(`/lab/appointments/${sunitaAppt.id}/results`, {
      method: 'POST',
      token: greenLeafToken,
      body: {
        action: 'draft',
        testedBy: 'Kiran Shah',
        ph: 6.75,
        nitrogen: 215,
      },
    });
    assert.strictEqual(saveDraft.status, 200);
    assert.strictEqual(saveDraft.body.data.result.result_status, 'draft');
    assert.strictEqual(saveDraft.body.data.result.ec, null);

    const verifyIncomplete = await request(`/lab/appointments/${sunitaAppt.id}/results`, {
      method: 'POST',
      token: greenLeafToken,
      body: {
        action: 'verify',
        testedBy: 'Kiran Shah',
        ph: 6.75,
        nitrogen: 215,
      },
    });
    assert.strictEqual(verifyIncomplete.status, 400);

    const publishDraft = await request(`/lab/appointments/${sunitaAppt.id}/publish-report`, {
      method: 'POST',
      token: greenLeafToken,
      body: { healthScore: 80, overallStatus: 'good' },
    });
    assert.strictEqual(publishDraft.status, 400);
    console.log('   PASS: Incomplete draft saved; verifying incomplete or publishing draft blocked (400).');

    console.log('3. Testing result review, verification & additional parameters...');
    const verifyComplete = await request(`/lab/appointments/${sunitaAppt.id}/results`, {
      method: 'POST',
      token: greenLeafToken,
      body: {
        action: 'verify',
        testedBy: 'Kiran Shah',
        verifiedBy: 'Dr. Meera Desai',
        ph: 6.75,
        ec: 0.41,
        organicCarbon: 0.64,
        nitrogen: 215,
        phosphorus: 24.5,
        potassium: 190,
        sulphur: 15.0,
        zinc: 0.9,
        iron: 4.8,
        boron: 0.7,
        additionalParameters: [{ name: 'Copper', value: 1.4, unit: 'mg/kg' }],
      },
    });
    assert.strictEqual(verifyComplete.status, 200);
    assert.strictEqual(verifyComplete.body.data.result.result_status, 'verified');
    assert.strictEqual(verifyComplete.body.data.result.verified_by, 'Dr. Meera Desai');
    assert.strictEqual(verifyComplete.body.data.result.additional_parameters.length, 1);
    console.log('   PASS: Complete parameters verified with staff attribution.');

    console.log('4. Testing finalized report publication, result history & farmer linkage...');
    const publishFinal = await request(`/lab/appointments/${sunitaAppt.id}/publish-report`, {
      method: 'POST',
      token: greenLeafToken,
      body: {
        healthScore: 84,
        overallStatus: 'good',
        labRemarks: 'Verified soil parameters are healthy for Rabi sowing.',
      },
    });
    assert.strictEqual(publishFinal.status, 201);
    const reportId = publishFinal.body.data.report.id;

    const historyRes = await request(`/lab/appointments/${sunitaAppt.id}/results`, {
      token: greenLeafToken,
    });
    assert.strictEqual(historyRes.status, 200);
    assert.strictEqual(historyRes.body.data.result.result_status, 'published');
    assert.strictEqual(historyRes.body.data.history.length, 3); // draft_saved, verified, published

    const revertDraft = await request(`/lab/appointments/${sunitaAppt.id}/results`, {
      method: 'POST',
      token: greenLeafToken,
      body: { action: 'draft', testedBy: 'Kiran Shah', ph: 7.0 },
    });
    assert.strictEqual(revertDraft.status, 400);

    // Sunita (owning farmer) views her published report
    const sunitaReport = await request(`/farmer/reports/${reportId}`, { token: sunitaToken });
    assert.strictEqual(sunitaReport.status, 200);
    assert.strictEqual(Number(sunitaReport.body.data.report.ph), 6.75);
    assert.strictEqual(sunitaReport.body.data.report.tested_by, 'Kiran Shah');

    // Ramesh (different farmer) cannot view Sunita's report
    const rameshReport = await request(`/farmer/reports/${reportId}`, { token: rameshToken });
    assert.strictEqual(rameshReport.status, 404);
    console.log('   PASS: Finalized report published, 3-step history recorded, farmer report linked.');

    console.log('5. Testing unauthorized access to result entry...');
    const farmerEnter = await request(`/lab/appointments/${sunitaAppt.id}/results`, {
      method: 'POST',
      token: sunitaToken,
      body: { action: 'draft', ph: 7.0 },
    });
    assert.strictEqual(farmerEnter.status, 403);

    const pendingLabEnter = await request(`/lab/appointments/${sunitaAppt.id}/results`, {
      method: 'POST',
      token: agriCareToken,
      body: { action: 'draft', ph: 7.0 },
    });
    assert.strictEqual(pendingLabEnter.status, 403);
    console.log('   PASS: Farmers and unapproved labs blocked (403) from entering results.');

    console.log('\nAll Laboratory Soil Test Result Entry, Validation, History & Permission tests passed!');
  } finally {
    server.close();
    await pool.end();
    await pgServer.stop();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runLabResultsTests().catch((err) => {
  console.error('Lab Results test suite failed:', err);
  process.exit(1);
});
