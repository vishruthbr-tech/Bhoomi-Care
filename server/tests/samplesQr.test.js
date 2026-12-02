process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_samples_qr_suite';
process.env.JWT_EXPIRES_IN = '1d';

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const EmbeddedPostgres = require('embedded-postgres').default;

async function runSampleQrTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-soil-qr-'));
  const testPort = 5437;
  process.env.DB_HOST = 'localhost';
  process.env.DB_PORT = String(testPort);
  process.env.DB_NAME = 'smart_soil_qr_test';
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
  await pgServer.createDatabase('smart_soil_qr_test');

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
    const adminToken = await loginAs('admin@smartsoil.org');

    // SS-2026-0002 is Sunita's confirmed appointment at GreenLeaf
    const greenDash = await request('/lab/dashboard', { token: greenLeafToken });
    const confirmedAppt = greenDash.body.data.appointments.find(
      (a) => a.booking_code === 'SS-2026-0002'
    );
    assert(confirmedAppt, 'Seeded confirmed appointment SS-2026-0002 not found');

    console.log('1. Testing unique Sample ID & QR code generation on accepted appointment...');
    const regRes = await request('/samples/register', {
      method: 'POST',
      token: greenLeafToken,
      body: {
        appointmentId: confirmedAppt.id,
        collectorName: 'Field Agent Kiran',
      },
    });
    assert.strictEqual(regRes.status, 201);
    const sample = regRes.body.data.sample;
    assert(sample.sample_code.startsWith('SMP-'));
    assert(sample.qrDataUrl.startsWith('data:image/png;base64,'));
    assert.strictEqual(sample.sample_status, 'appointment_confirmed');
    assert.strictEqual(sample.history.length, 1);
    console.log(`   PASS: Registered ${sample.sample_code} with PNG QR code & initial history.`);

    console.log('2. Testing QR scanning (raw code & JSON QR payload)...');
    const scanByCode = await request(`/samples/scan/${sample.sample_code}`, {
      token: greenLeafToken,
    });
    assert.strictEqual(scanByCode.status, 200);
    assert.strictEqual(scanByCode.body.data.sample.booking_code, 'SS-2026-0002');

    const encodedPayload = encodeURIComponent(sample.qr_payload);
    const scanByPayload = await request(`/samples/scan/${encodedPayload}`, {
      token: greenLeafToken,
    });
    assert.strictEqual(scanByPayload.status, 200);
    assert.strictEqual(scanByPayload.body.data.sample.sample_code, sample.sample_code);
    console.log('   PASS: QR scan retrieved exact sample, farm, and farmer details.');

    console.log('3. Testing unauthorized access to QR registration, scanning & status updates...');
    const unauthScan = await request(`/samples/scan/${sample.sample_code}`);
    assert.strictEqual(unauthScan.status, 401);

    const farmerUpdate = await request(`/samples/${sample.sample_code}/status`, {
      method: 'PATCH',
      token: sunitaToken,
      body: { status: 'testing_completed' },
    });
    assert.strictEqual(farmerUpdate.status, 403);

    const adminUpdate = await request(`/samples/${sample.sample_code}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'testing_completed' },
    });
    assert.strictEqual(adminUpdate.status, 403);

    const pendingLabScan = await request(`/samples/scan/${sample.sample_code}`, {
      token: agriCareToken,
    });
    assert.strictEqual(pendingLabScan.status, 403);

    // Approve AgriCare and verify cross-lab isolation (AgriCare cannot scan/update GreenLeaf's sample)
    const agriDash = await request('/lab/dashboard', { token: agriCareToken });
    const agriLabId = agriDash.body.data.profile.id;
    await request(`/admin/labs/${agriLabId}/verify`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'approved' },
    });

    const crossLabScan = await request(`/samples/scan/${sample.sample_code}`, {
      token: agriCareToken,
    });
    assert.strictEqual(crossLabScan.status, 404);

    const crossLabUpdate = await request(`/samples/${sample.sample_code}/status`, {
      method: 'PATCH',
      token: agriCareToken,
      body: { status: 'sample_received' },
    });
    assert.strictEqual(crossLabUpdate.status, 404);
    console.log('   PASS: Farmers, admins, unapproved labs, and other labs blocked from updating.');

    console.log('4. Testing 6-stage workflow transitions & timestamped history...');
    const stages = [
      { status: 'sample_collected', sampleCondition: 'acceptable', notes: 'Collected from Rampur plot.' },
      { status: 'sample_received', sampleCondition: 'acceptable', notes: 'Received at lab reception.' },
      { status: 'testing_in_progress', notes: 'NPK & pH analysis started.' },
      { status: 'testing_completed', notes: 'All chemical parameters verified.' },
      { status: 'report_published', notes: 'Soil Health Card published.' },
    ];

    for (const step of stages) {
      const upd = await request(`/samples/${sample.sample_code}/status`, {
        method: 'PATCH',
        token: greenLeafToken,
        body: step,
      });
      assert.strictEqual(upd.status, 200);
      assert.strictEqual(upd.body.data.sample.sample_status, step.status);
    }

    const finalScan = await request(`/samples/scan/${sample.sample_code}`, {
      token: greenLeafToken,
    });
    assert.strictEqual(finalScan.body.data.sample.history.length, 6);
    assert(finalScan.body.data.sample.collected_at, 'collected_at should be recorded');
    assert(finalScan.body.data.sample.received_at, 'received_at should be recorded');
    console.log('   PASS: All 6 workflow stages and timestamped history entries recorded.');

    console.log('5. Testing Farmer sample tracking & cross-farmer isolation...');
    const sunitaTrack = await request(`/samples/${sample.sample_code}/track`, {
      token: sunitaToken,
    });
    assert.strictEqual(sunitaTrack.status, 200);
    assert.strictEqual(sunitaTrack.body.data.sample.history.length, 6);

    const rameshTrackSunita = await request(`/samples/${sample.sample_code}/track`, {
      token: rameshToken,
    });
    assert.strictEqual(rameshTrackSunita.status, 404);
    console.log('   PASS: Farmer tracks own sample timeline; other farmers blocked (404).');

    console.log('\nAll QR Sample Identification, Scanning, History, and Permission tests passed!');
  } finally {
    server.close();
    await pool.end();
    await pgServer.stop();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runSampleQrTests().catch((err) => {
  console.error('Sample QR test suite failed:', err);
  process.exit(1);
});
