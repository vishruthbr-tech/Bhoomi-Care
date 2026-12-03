process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_maps_notifications_suite';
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

async function runMapsAndNotificationsTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-soil-notif-'));
  const testPort = 5444;
  process.env.DB_HOST = 'localhost';
  process.env.DB_PORT = String(testPort);
  process.env.DB_NAME = 'smart_soil_notif_test';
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
  await pgServer.createDatabase('smart_soil_notif_test');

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
    const greenLeafToken = await loginAs('contact@greenleaflab.org');

    console.log('1. Testing laboratory location search & map coordinate data...');
    const labsRes = await request('/appointments/labs?district=Anand&state=Gujarat');
    assert.strictEqual(labsRes.status, 200);
    assert.strictEqual(labsRes.body.data.laboratories.length, 1);
    const lab = labsRes.body.data.laboratories[0];
    assert.strictEqual(lab.lab_name, 'GreenLeaf Soil Testing Center');
    assert.strictEqual(Number(lab.latitude), 22.5645);
    assert.strictEqual(Number(lab.longitude), 72.9289);

    const noMatch = await request('/appointments/labs?district=UnknownCity');
    assert.strictEqual(noMatch.body.data.laboratories.length, 0);
    console.log('   PASS: Location search and map coordinates verified.');

    console.log('2. Testing all 6 notification events (website sent + graceful unavailable email/SMS)...');
    await request('/lab/availability', {
      method: 'PUT',
      token: greenLeafToken,
      body: {
        dailyCapacity: 20,
        availableWeekdays: [0, 1, 2, 3, 4, 5, 6],
        availableTimeSlots: ['09:00 AM - 11:00 AM', '11:00 AM - 01:00 PM'],
      },
    });

    const rameshDash = await request('/farmer/dashboard', { token: rameshToken });
    const farmId = rameshDash.body.data.farms[0].id;

    // Book 2 appointments
    const book1 = await request('/appointments', {
      method: 'POST',
      token: rameshToken,
      body: {
        farmId,
        labId: lab.id,
        testPackage: 'Complete Soil Health',
        appointmentDate: addDaysIso(3),
        timeSlot: '09:00 AM - 11:00 AM',
        collectionType: 'drop_off',
      },
    });
    const appt1Id = book1.body.data.appointment.id;

    const book2 = await request('/appointments', {
      method: 'POST',
      token: rameshToken,
      body: {
        farmId,
        labId: lab.id,
        testPackage: 'Basic NPK + pH',
        appointmentDate: addDaysIso(4),
        timeSlot: '11:00 AM - 01:00 PM',
        collectionType: 'drop_off',
      },
    });
    const appt2Id = book2.body.data.appointment.id;

    // Event 1: Appointment cancellation
    const cancelRes = await request(`/appointments/${appt2Id}/cancel`, {
      method: 'PATCH',
      token: rameshToken,
      body: { reason: 'Testing cancellation notification' },
    });
    assert.strictEqual(cancelRes.status, 200);

    // Event 2: Appointment confirmation
    const confirmRes = await request(`/lab/appointments/${appt1Id}/decision`, {
      method: 'PATCH',
      token: greenLeafToken,
      body: { decision: 'accept' },
    });
    assert.strictEqual(confirmRes.status, 200);

    // Register sample QR
    const regSample = await request('/samples/register', {
      method: 'POST',
      token: greenLeafToken,
      body: { appointmentId: appt1Id },
    });
    const sampleCode = regSample.body.data.sample.sample_code;

    // Event 3: Sample received
    const recvRes = await request(`/samples/${sampleCode}/status`, {
      method: 'PATCH',
      token: greenLeafToken,
      body: { status: 'sample_received', sampleCondition: 'acceptable' },
    });
    assert.strictEqual(recvRes.status, 200);

    // Event 4: Testing started
    const startRes = await request(`/samples/${sampleCode}/status`, {
      method: 'PATCH',
      token: greenLeafToken,
      body: { status: 'testing_in_progress' },
    });
    assert.strictEqual(startRes.status, 200);

    // Event 5: Testing completed
    const compRes = await request(`/samples/${sampleCode}/status`, {
      method: 'PATCH',
      token: greenLeafToken,
      body: { status: 'testing_completed' },
    });
    assert.strictEqual(compRes.status, 200);

    // Enter verified results & Event 6: Report published
    await request(`/lab/appointments/${appt1Id}/results`, {
      method: 'POST',
      token: greenLeafToken,
      body: {
        action: 'verify',
        testedBy: 'Kiran Shah',
        verifiedBy: 'Dr. Meera Desai',
        ph: 6.9,
        ec: 0.4,
        organicCarbon: 0.7,
        nitrogen: 290,
        phosphorus: 25,
        potassium: 190,
      },
    });
    const pubRes = await request(`/lab/appointments/${appt1Id}/publish-report`, {
      method: 'POST',
      token: greenLeafToken,
      body: { healthScore: 85, overallStatus: 'optimal' },
    });
    assert.strictEqual(pubRes.status, 201);

    const logsRes = await request('/farmer/notification-logs', { token: rameshToken });
    assert.strictEqual(logsRes.status, 200);
    const logs = logsRes.body.data.logs;

    const expectedEvents = [
      'appointment_cancelled',
      'appointment_confirmed',
      'sample_received',
      'testing_started',
      'testing_completed',
      'report_published',
    ];
    for (const evt of expectedEvents) {
      assert(
        logs.some((l) => l.event_type === evt && l.channel === 'website' && l.status === 'sent'),
        `Missing website notification log for event ${evt}`
      );
      assert(
        logs.some((l) => l.event_type === evt && l.channel === 'email' && l.status === 'unavailable'),
        `Missing unavailable email log for event ${evt}`
      );
      assert(
        logs.some((l) => l.event_type === evt && l.channel === 'sms' && l.status === 'unavailable'),
        `Missing unavailable SMS log for event ${evt}`
      );
    }
    console.log('   PASS: All 6 notification events logged across website, email, and SMS channels.');

    console.log('3. Testing external Email/SMS provider failure handling...');
    process.env.SMTP_HOST = '127.0.0.1';
    process.env.SMTP_PORT = '1'; // Unreachable port
    process.env.SMTP_USER = 'test';
    process.env.SMTP_PASS = 'test';
    process.env.TWILIO_ACCOUNT_SID = 'AC_INVALID';
    process.env.TWILIO_AUTH_TOKEN = 'invalid_token';
    process.env.TWILIO_FROM_NUMBER = '+15005550006';

    // Book & cancel one more appointment to trigger failing external providers
    const book3 = await request('/appointments', {
      method: 'POST',
      token: rameshToken,
      body: {
        farmId,
        labId: lab.id,
        testPackage: 'Basic NPK + pH',
        appointmentDate: addDaysIso(5),
        timeSlot: '09:00 AM - 11:00 AM',
        collectionType: 'drop_off',
      },
    });
    const cancel3 = await request(`/appointments/${book3.body.data.appointment.id}/cancel`, {
      method: 'PATCH',
      token: rameshToken,
      body: { reason: 'Testing external failure resilience' },
    });
    assert.strictEqual(cancel3.status, 200);

    const logsAfterFail = await request('/farmer/notification-logs', { token: rameshToken });
    const latestLogs = logsAfterFail.body.data.logs;
    assert(latestLogs.some((l) => l.channel === 'email' && l.status === 'failed'));
    assert(latestLogs.some((l) => l.channel === 'sms' && l.status === 'failed'));
    console.log('   PASS: External Email/SMS failures caught gracefully and logged as failed without crashing.');

    console.log('\nAll Laboratory Maps & Multi-Channel Notification tests passed!');
  } finally {
    server.close();
    await pool.end();
    await pgServer.stop();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runMapsAndNotificationsTests().catch((err) => {
  console.error('Maps & Notifications test suite failed:', err);
  process.exit(1);
});
