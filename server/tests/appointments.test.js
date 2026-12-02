process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_appointments_suite';
process.env.JWT_EXPIRES_IN = '1d';

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const EmbeddedPostgres = require('embedded-postgres').default;

function addDaysIso(daysFromToday) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromToday);
  return d.toISOString().slice(0, 10);
}

async function runAppointmentTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-soil-appt-'));
  const testPort = 5436;
  process.env.DB_HOST = 'localhost';
  process.env.DB_PORT = String(testPort);
  process.env.DB_NAME = 'smart_soil_appt_test';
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
  await pgServer.createDatabase('smart_soil_appt_test');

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

    console.log('1. Testing laboratory search & location/service filtering...');
    const allLabs = await request('/appointments/labs');
    assert.strictEqual(allLabs.status, 200);
    assert.strictEqual(allLabs.body.data.laboratories.length, 1); // Only approved lab
    const labId = allLabs.body.data.laboratories[0].id;

    const filteredLabs = await request('/appointments/labs?district=Anand&state=Gujarat');
    assert.strictEqual(filteredLabs.status, 200);
    assert.strictEqual(filteredLabs.body.data.laboratories.length, 1);

    const noMatchLabs = await request('/appointments/labs?district=NonExistentDistrict');
    assert.strictEqual(noMatchLabs.status, 200);
    assert.strictEqual(noMatchLabs.body.data.laboratories.length, 0);
    console.log('   PASS: Approved laboratory search and location filtering verified.');

    console.log('2. Testing lab availability configuration & backend date/slot validation...');
    const blockedDate = addDaysIso(4);
    const openDate1 = addDaysIso(5);
    const openDate2 = addDaysIso(6);

    const availConfig = await request('/lab/availability', {
      method: 'PUT',
      token: greenLeafToken,
      body: {
        dailyCapacity: 2,
        availableWeekdays: [0, 1, 2, 3, 4, 5, 6],
        availableTimeSlots: ['09:00 AM - 11:00 AM', '11:00 AM - 01:00 PM'],
        unavailableDates: [blockedDate],
      },
    });
    assert.strictEqual(availConfig.status, 200);

    const rameshFarmsRes = await request('/farmer/farms', { token: rameshToken });
    const rameshFarmId = rameshFarmsRes.body.data.farms[0].id;

    const sunitaFarmsRes = await request('/farmer/farms', { token: sunitaToken });
    const sunitaFarmId = sunitaFarmsRes.body.data.farms[0].id;

    const pastBooking = await request('/appointments', {
      method: 'POST',
      token: rameshToken,
      body: {
        farmId: rameshFarmId,
        labId,
        testPackage: 'Complete Soil Health',
        appointmentDate: addDaysIso(-1),
        timeSlot: '09:00 AM - 11:00 AM',
        collectionType: 'drop_off',
      },
    });
    assert.strictEqual(pastBooking.status, 400);

    const blockedBooking = await request('/appointments', {
      method: 'POST',
      token: rameshToken,
      body: {
        farmId: rameshFarmId,
        labId,
        testPackage: 'Complete Soil Health',
        appointmentDate: blockedDate,
        timeSlot: '09:00 AM - 11:00 AM',
        collectionType: 'drop_off',
      },
    });
    assert.strictEqual(blockedBooking.status, 400);

    const badSlotBooking = await request('/appointments', {
      method: 'POST',
      token: rameshToken,
      body: {
        farmId: rameshFarmId,
        labId,
        testPackage: 'Complete Soil Health',
        appointmentDate: openDate1,
        timeSlot: '08:00 PM - 10:00 PM',
        collectionType: 'drop_off',
      },
    });
    assert.strictEqual(badSlotBooking.status, 400);
    console.log('   PASS: Past dates, blocked dates, and invalid time slots rejected (400).');

    console.log('3. Testing booking creation, unique ID, notifications & double-booking prevention...');
    const firstBooking = await request('/appointments', {
      method: 'POST',
      token: rameshToken,
      body: {
        farmId: rameshFarmId,
        labId,
        testPackage: 'Complete Soil Health',
        appointmentDate: openDate1,
        timeSlot: '09:00 AM - 11:00 AM',
        collectionType: 'drop_off',
      },
    });
    assert.strictEqual(firstBooking.status, 201);
    const booking1 = firstBooking.body.data.appointment;
    assert(booking1.booking_code.startsWith('SS-'));

    const doubleBook = await request('/appointments', {
      method: 'POST',
      token: rameshToken,
      body: {
        farmId: rameshFarmId,
        labId,
        testPackage: 'Basic NPK + pH',
        appointmentDate: openDate1,
        timeSlot: '09:00 AM - 11:00 AM',
        collectionType: 'drop_off',
      },
    });
    assert.strictEqual(doubleBook.status, 409);

    const rameshNotifs = await request('/farmer/notifications', { token: rameshToken });
    assert(
      rameshNotifs.body.data.notifications.some(
        (n) => n.title === 'Booking Submitted' && n.reference_id === booking1.id
      )
    );
    console.log('   PASS: Booking created with unique ID, notification sent, double-booking blocked (409).');

    console.log('4. Testing simultaneous booking attempts (overbooking prevention under FOR UPDATE)...');
    // Capacity is 2 on openDate1, and 1 slot is already taken by booking1.
    // Create 4 extra farms for Sunita so 5 concurrent requests target the remaining 1 capacity slot.
    const extraFarmIds = [sunitaFarmId];
    for (let i = 1; i <= 4; i += 1) {
      const fRes = await request('/farmer/farms', {
        method: 'POST',
        token: sunitaToken,
        body: {
          farmName: `Concurrent Plot ${i}`,
          areaAcres: 2.0,
          district: 'Karnal',
          state: 'Haryana',
          soilType: 'Loamy',
          irrigationType: 'Canal',
        },
      });
      assert.strictEqual(fRes.status, 201);
      extraFarmIds.push(fRes.body.data.farm.id);
    }

    const concurrentAttempts = await Promise.all(
      extraFarmIds.map((fId) =>
        request('/appointments', {
          method: 'POST',
          token: sunitaToken,
          body: {
            farmId: fId,
            labId,
            testPackage: 'Complete Soil Health',
            appointmentDate: openDate1,
            timeSlot: '11:00 AM - 01:00 PM',
            collectionType: 'drop_off',
          },
        })
      )
    );

    const createdCount = concurrentAttempts.filter((r) => r.status === 201).length;
    const conflictCount = concurrentAttempts.filter((r) => r.status === 409).length;
    assert.strictEqual(createdCount, 1, `Expected 1 booking to succeed, got ${createdCount}`);
    assert.strictEqual(conflictCount, 4, `Expected 4 bookings to hit capacity (409), got ${conflictCount}`);
    console.log('   PASS: 5 simultaneous requests -> exactly 1 succeeded, 4 rejected (409), 0 overbooking.');

    console.log('5. Testing reschedule, cancellation & capacity release workflows...');
    // Cross-farmer isolation: Sunita cannot cancel or reschedule Ramesh's booking1
    const sunitaCancelRamesh = await request(`/appointments/${booking1.id}/cancel`, {
      method: 'PATCH',
      token: sunitaToken,
      body: { reason: 'Unauthorized attempt' },
    });
    assert.strictEqual(sunitaCancelRamesh.status, 404);

    // Ramesh reschedules booking1 from openDate1 to openDate2
    const rescheduleRes = await request(`/appointments/${booking1.id}/reschedule`, {
      method: 'PATCH',
      token: rameshToken,
      body: {
        appointmentDate: openDate2,
        timeSlot: '11:00 AM - 01:00 PM',
      },
    });
    assert.strictEqual(rescheduleRes.status, 200);
    assert.strictEqual(
      String(rescheduleRes.body.data.appointment.appointment_date).slice(0, 10),
      openDate2
    );

    // Since booking1 moved off openDate1, openDate1 now has 1/2 capacity free again!
    const availAfterReschedule = await request(
      `/appointments/labs/${labId}/availability?date=${openDate1}`
    );
    assert.strictEqual(availAfterReschedule.body.data.remainingCapacity, 1);

    // Ramesh cancels booking1
    const cancelRes = await request(`/appointments/${booking1.id}/cancel`, {
      method: 'PATCH',
      token: rameshToken,
      body: { reason: 'Rain delayed soil sampling' },
    });
    assert.strictEqual(cancelRes.status, 200);
    assert.strictEqual(cancelRes.body.data.appointment.status, 'cancelled');

    const historyRes = await request('/appointments/my', { token: rameshToken });
    assert.strictEqual(historyRes.status, 200);
    assert(historyRes.body.data.appointments.some((a) => a.id === booking1.id && a.status === 'cancelled'));
    console.log('   PASS: Reschedule, cancellation, capacity release, and booking history verified.');

    console.log('\nAll Appointment Booking, Concurrency, Capacity, and Cancellation tests passed!');
  } finally {
    server.close();
    await pool.end();
    await pgServer.stop();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runAppointmentTests().catch((err) => {
  console.error('Appointment test suite failed:', err);
  process.exit(1);
});
