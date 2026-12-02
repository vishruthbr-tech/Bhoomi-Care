process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_analytics_suite';
process.env.JWT_EXPIRES_IN = '1d';

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const EmbeddedPostgres = require('embedded-postgres').default;

function addDaysIso(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

async function runAnalyticsTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-soil-analytics-'));
  const testPort = 5440;
  process.env.DB_HOST = 'localhost';
  process.env.DB_PORT = String(testPort);
  process.env.DB_NAME = 'smart_soil_analytics_test';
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
  await pgServer.createDatabase('smart_soil_analytics_test');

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
    const greenLeafToken = await loginAs('contact@greenleaflab.org');

    const rameshDash = await request('/farmer/dashboard', { token: rameshToken });
    const eastCanalId = rameshDash.body.data.farms[0].id;
    const firstReportId = rameshDash.body.data.recentReports[0].id;

    // Book, accept, enter verified results, and publish a 2nd report for East Canal Plot
    const labsRes = await request('/appointments/labs');
    const labId = labsRes.body.data.laboratories[0].id;

    const bookRes = await request('/appointments', {
      method: 'POST',
      token: rameshToken,
      body: {
        farmId: eastCanalId,
        labId,
        testPackage: 'Complete Soil Health',
        appointmentDate: addDaysIso(2),
        timeSlot: '09:00 AM - 11:00 AM',
        collectionType: 'drop_off',
      },
    });
    assert.strictEqual(bookRes.status, 201);
    const appt2Id = bookRes.body.data.appointment.id;

    await request(`/lab/appointments/${appt2Id}/decision`, {
      method: 'PATCH',
      token: greenLeafToken,
      body: { decision: 'accept' },
    });

    await request(`/lab/appointments/${appt2Id}/results`, {
      method: 'POST',
      token: greenLeafToken,
      body: {
        action: 'verify',
        testedBy: 'Kiran Shah',
        verifiedBy: 'Dr. Meera Desai',
        ph: 7.1,
        ec: 0.35,
        organicCarbon: 0.74,
        nitrogen: 295,
        phosphorus: 26,
        potassium: 205,
      },
    });

    const pub2 = await request(`/lab/appointments/${appt2Id}/publish-report`, {
      method: 'POST',
      token: greenLeafToken,
      body: { healthScore: 88, overallStatus: 'optimal', labRemarks: 'Improved nitrogen.' },
    });
    assert.strictEqual(pub2.status, 201);
    const secondReportId = pub2.body.data.report.id;

    console.log('1. Testing analytics data, Chart.js time-series & report comparison...');
    const analytics = await request(`/farmer/analytics?farmId=${eastCanalId}`, {
      token: rameshToken,
    });
    assert.strictEqual(analytics.status, 200);
    const data = analytics.body.data;
    assert.strictEqual(data.reports.length, 2);
    assert.strictEqual(data.selectedReport.id, secondReportId);
    assert.strictEqual(data.previousReport.id, firstReportId);
    assert.strictEqual(data.timeSeries.length, 2);
    assert.strictEqual(data.timeSeries[0].healthScore, 78);
    assert.strictEqual(data.timeSeries[1].healthScore, 88);

    const nitrogenComp = data.comparison.find((c) => c.key === 'nitrogen');
    assert.strictEqual(nitrogenComp.previousValue, 210);
    assert.strictEqual(nitrogenComp.currentValue, 295);
    assert.strictEqual(nitrogenComp.delta, 85);
    assert.strictEqual(nitrogenComp.previousStatus, 'Low');
    assert.strictEqual(nitrogenComp.currentStatus, 'Medium (Optimal)');

    const phComp = data.comparison.find((c) => c.key === 'ph');
    assert.strictEqual(phComp.delta, 0.25);
    assert.strictEqual(phComp.currentStatus, 'Neutral (Optimal)');
    console.log('   PASS: Exact PostgreSQL measurements, deltas, and reference classifications verified.');

    console.log('2. Testing farm-wise filtering & testing date selection...');
    const secondFarmRes = await request('/farmer/farms', {
      method: 'POST',
      token: rameshToken,
      body: {
        farmName: 'South Orchard',
        areaAcres: 2.5,
        district: 'Anand',
        state: 'Gujarat',
        soilType: 'Loamy',
        irrigationType: 'Drip',
      },
    });
    const southOrchardId = secondFarmRes.body.data.farm.id;

    const emptyFarmAnalytics = await request(`/farmer/analytics?farmId=${southOrchardId}`, {
      token: rameshToken,
    });
    assert.strictEqual(emptyFarmAnalytics.status, 200);
    assert.strictEqual(emptyFarmAnalytics.body.data.reports.length, 0);
    assert.strictEqual(emptyFarmAnalytics.body.data.selectedReport, null);

    const specificReport = await request(
      `/farmer/analytics?farmId=${eastCanalId}&reportId=${firstReportId}`,
      { token: rameshToken }
    );
    assert.strictEqual(specificReport.body.data.selectedReport.id, firstReportId);
    console.log('   PASS: Farm-wise filtering and testing date selection verified.');

    console.log('3. Testing analytics access permissions...');
    const unauth = await request('/farmer/analytics');
    assert.strictEqual(unauth.status, 401);

    const labBlocked = await request('/farmer/analytics', { token: greenLeafToken });
    assert.strictEqual(labBlocked.status, 403);

    const sunitaOtherFarm = await request(`/farmer/analytics?farmId=${eastCanalId}`, {
      token: sunitaToken,
    });
    assert.strictEqual(sunitaOtherFarm.status, 404);
    console.log('   PASS: Unauthenticated (401), non-farmer (403), and cross-farmer farm (404) blocked.');

    console.log('\nAll Soil Health Analytics, Comparison, Time-Series & Permission tests passed!');
  } finally {
    server.close();
    await pool.end();
    await pgServer.stop();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runAnalyticsTests().catch((err) => {
  console.error('Analytics test suite failed:', err);
  process.exit(1);
});
