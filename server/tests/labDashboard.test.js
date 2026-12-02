process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_lab_dashboard_suite';
process.env.JWT_EXPIRES_IN = '1d';

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const EmbeddedPostgres = require('embedded-postgres').default;

async function runLabDashboardTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-soil-lab-'));
  const testPort = 5435;
  process.env.DB_HOST = 'localhost';
  process.env.DB_PORT = String(testPort);
  process.env.DB_NAME = 'smart_soil_lab_test';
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
  await pgServer.createDatabase('smart_soil_lab_test');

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
    const farmerToken = await loginAs('ramesh.farmer@smartsoil.org');
    const adminToken = await loginAs('admin@smartsoil.org');

    console.log('1. Testing authentication & role-based access control on /lab/*...');
    const unauth = await request('/lab/dashboard');
    assert.strictEqual(unauth.status, 401);

    const farmerBlocked = await request('/lab/dashboard', { token: farmerToken });
    assert.strictEqual(farmerBlocked.status, 403);

    const adminBlocked = await request('/lab/profile', { token: adminToken });
    assert.strictEqual(adminBlocked.status, 403);
    console.log('   PASS: Unauthenticated (401) and non-lab roles (403) blocked.');

    console.log('2. Testing unapproved (PENDING) laboratory restrictions...');
    const pendingDash = await request('/lab/dashboard', { token: agriCareToken });
    assert.strictEqual(pendingDash.status, 200);
    assert.strictEqual(pendingDash.body.data.verificationStatus, 'pending');
    assert.strictEqual(pendingDash.body.data.appointments.length, 0);
    assert.strictEqual(pendingDash.body.data.reports.length, 0);

    const pendingAppts = await request('/lab/appointments', { token: agriCareToken });
    assert.strictEqual(pendingAppts.status, 403);

    const pendingDecision = await request('/lab/appointments/1/decision', {
      method: 'PATCH',
      token: agriCareToken,
      body: { decision: 'accept' },
    });
    assert.strictEqual(pendingDecision.status, 403);

    const pendingSample = await request('/lab/appointments/1/sample', {
      method: 'PUT',
      token: agriCareToken,
      body: { sampleCode: 'SMP-BLK', sampleCondition: 'acceptable' },
    });
    assert.strictEqual(pendingSample.status, 403);

    const pendingResults = await request('/lab/appointments/1/results', {
      method: 'POST',
      token: agriCareToken,
      body: {
        testedBy: 'Test Analyst',
        ph: 6.8,
        ec: 0.4,
        organicCarbon: 0.6,
        nitrogen: 200,
        phosphorus: 20,
        potassium: 180,
      },
    });
    assert.strictEqual(pendingResults.status, 403);

    const pendingPublish = await request('/lab/appointments/1/publish-report', {
      method: 'POST',
      token: agriCareToken,
      body: { healthScore: 80, overallStatus: 'good' },
    });
    assert.strictEqual(pendingPublish.status, 403);
    console.log('   PASS: Pending lab blocked (403) from all operational & report-publishing endpoints.');

    console.log('3. Testing approved laboratory profile, capacity, services & real dashboard data...');
    const greenDash = await request('/lab/dashboard', { token: greenLeafToken });
    assert.strictEqual(greenDash.status, 200);
    assert.strictEqual(greenDash.body.data.verificationStatus, 'approved');
    assert.strictEqual(greenDash.body.data.stats.appointments, 2);
    assert.strictEqual(greenDash.body.data.stats.publishedReports, 1);
    assert.strictEqual(greenDash.body.data.reports[0].report_code, 'RPT-2026-0001');

    const updateProfile = await request('/lab/profile', {
      method: 'PUT',
      token: greenLeafToken,
      body: {
        labName: 'GreenLeaf Soil Testing Center',
        contactPhone: '9000000004',
        address: 'Plot 14, Krishi Mandi Road, Anand',
        district: 'Anand',
        state: 'Gujarat',
        latitude: 22.564518,
        longitude: 72.928871,
        dailyCapacity: 25,
        baseFee: 275,
        servicesOffered: ['Basic NPK + pH', 'Complete Soil Health', 'Micronutrient Panel'],
      },
    });
    assert.strictEqual(updateProfile.status, 200);
    assert.strictEqual(updateProfile.body.data.profile.daily_capacity, 25);
    assert.strictEqual(Number(updateProfile.body.data.profile.latitude), 22.564518);
    assert.strictEqual(updateProfile.body.data.profile.services_offered.length, 3);
    console.log('   PASS: Lab profile, map coordinates, capacity, and services updated.');

    console.log('4. Testing cross-lab isolation (lab can only access its own assigned records)...');
    const agriCareLabId = pendingDash.body.data.profile.id;
    const approveAgriCare = await request(`/admin/labs/${agriCareLabId}/verify`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'approved' },
    });
    assert.strictEqual(approveAgriCare.status, 200);

    const agriCareAppts = await request('/lab/appointments', { token: agriCareToken });
    assert.strictEqual(agriCareAppts.status, 200);
    assert.strictEqual(agriCareAppts.body.data.appointments.length, 0);

    const greenLeafApptId = greenDash.body.data.appointments.find(
      (a) => a.booking_code === 'SS-2026-0002'
    ).id;

    const crossSample = await request(`/lab/appointments/${greenLeafApptId}/sample`, {
      method: 'PUT',
      token: agriCareToken,
      body: { sampleCode: 'SMP-HIJACK', sampleCondition: 'acceptable' },
    });
    assert.strictEqual(crossSample.status, 404);

    const crossPublish = await request(`/lab/appointments/${greenLeafApptId}/publish-report`, {
      method: 'POST',
      token: agriCareToken,
      body: { healthScore: 90, overallStatus: 'optimal' },
    });
    assert.strictEqual(crossPublish.status, 404);
    console.log('   PASS: Cross-lab access to another lab appointment blocked (404).');

    console.log('5. Testing accept/reject, sample management, results entry & report publication...');
    // Create two pending appointments assigned to GreenLeaf
    const greenLeafId = greenDash.body.data.profile.id;
    const apptInsert = await pool.query(
      `INSERT INTO appointments (
         booking_code, farmer_id, farm_id, lab_id, test_package,
         appointment_date, time_slot, collection_type, status, total_fee
       )
       SELECT
         v.code, f.id, fm.id, $1, 'Complete Soil Health',
         CURRENT_DATE + INTERVAL '3 days', v.slot, 'drop_off', 'pending', 275.00
       FROM farmers f
       JOIN users u ON u.id = f.user_id
       JOIN farms fm ON fm.farmer_id = f.id
       CROSS JOIN (VALUES ('SS-2026-1001', '09:00 AM - 11:00 AM'), ('SS-2026-1002', '11:00 AM - 01:00 PM')) AS v(code, slot)
       WHERE u.email = 'ramesh.farmer@smartsoil.org'
       RETURNING id, booking_code`,
      [greenLeafId]
    );
    const acceptApptId = apptInsert.rows.find((r) => r.booking_code === 'SS-2026-1001').id;
    const rejectApptId = apptInsert.rows.find((r) => r.booking_code === 'SS-2026-1002').id;

    const rejectRes = await request(`/lab/appointments/${rejectApptId}/decision`, {
      method: 'PATCH',
      token: greenLeafToken,
      body: { decision: 'reject', reason: 'Equipment maintenance on selected date.' },
    });
    assert.strictEqual(rejectRes.status, 200);
    assert.strictEqual(rejectRes.body.data.appointment.status, 'rejected');

    const acceptRes = await request(`/lab/appointments/${acceptApptId}/decision`, {
      method: 'PATCH',
      token: greenLeafToken,
      body: { decision: 'accept' },
    });
    assert.strictEqual(acceptRes.status, 200);
    assert.strictEqual(acceptRes.body.data.appointment.status, 'confirmed');

    // Cannot publish report before results are entered
    const publishEarly = await request(`/lab/appointments/${acceptApptId}/publish-report`, {
      method: 'POST',
      token: greenLeafToken,
      body: { healthScore: 82, overallStatus: 'good' },
    });
    assert.strictEqual(publishEarly.status, 400);

    // Log sample
    const sampleRes = await request(`/lab/appointments/${acceptApptId}/sample`, {
      method: 'PUT',
      token: greenLeafToken,
      body: {
        sampleCode: 'SMP-2026-1001',
        collectorName: 'Ramesh Patel',
        sampleCondition: 'acceptable',
        nextStatus: 'testing',
        notes: 'Dry composite sample received in good condition.',
      },
    });
    assert.strictEqual(sampleRes.status, 200);
    assert.strictEqual(sampleRes.body.data.appointmentStatus, 'testing');

    // Save results
    const resultsRes = await request(`/lab/appointments/${acceptApptId}/results`, {
      method: 'POST',
      token: greenLeafToken,
      body: {
        testedBy: 'Kiran Shah',
        ph: 7.1,
        ec: 0.38,
        organicCarbon: 0.72,
        nitrogen: 245,
        phosphorus: 26,
        potassium: 195,
      },
    });
    assert.strictEqual(resultsRes.status, 200);

    // Publish report
    const publishRes = await request(`/lab/appointments/${acceptApptId}/publish-report`, {
      method: 'POST',
      token: greenLeafToken,
      body: {
        healthScore: 86,
        overallStatus: 'optimal',
        labRemarks: 'Well-balanced soil nutrients for upcoming Rabi season.',
      },
    });
    assert.strictEqual(publishRes.status, 201);
    assert.strictEqual(publishRes.body.data.report.health_score, 86);

    const finalDash = await request('/lab/dashboard', { token: greenLeafToken });
    assert.strictEqual(finalDash.body.data.stats.publishedReports, 2);
    assert.strictEqual(finalDash.body.data.stats.completedTests, 2);
    console.log('   PASS: Full appointment, sample, result, and report publication lifecycle verified.');

    console.log('\nAll Laboratory Dashboard operations, isolation, and RBAC tests passed!');
  } finally {
    server.close();
    await pool.end();
    await pgServer.stop();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runLabDashboardTests().catch((err) => {
  console.error('Laboratory Dashboard test suite failed:', err);
  process.exit(1);
});
