process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_farmer_dashboard_suite';
process.env.JWT_EXPIRES_IN = '1d';

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const EmbeddedPostgres = require('embedded-postgres').default;

async function runFarmerDashboardTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-soil-farmer-'));
  const testPort = 5434;
  process.env.DB_HOST = 'localhost';
  process.env.DB_PORT = String(testPort);
  process.env.DB_NAME = 'smart_soil_farmer_test';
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
  await pgServer.createDatabase('smart_soil_farmer_test');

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
    const adminToken = await loginAs('admin@smartsoil.org');

    console.log('1. Testing authentication & role-based access control on /farmer/*...');
    const unauth = await request('/farmer/dashboard');
    assert.strictEqual(unauth.status, 401);

    const labBlocked = await request('/farmer/dashboard', { token: labToken });
    assert.strictEqual(labBlocked.status, 403);

    const adminBlocked = await request('/farmer/farms', { token: adminToken });
    assert.strictEqual(adminBlocked.status, 403);
    console.log('   PASS: Unauthenticated (401) and non-farmer roles (403) blocked.');

    console.log('2. Testing real PostgreSQL dashboard summary, reports & sample tracking...');
    const dash = await request('/farmer/dashboard', { token: rameshToken });
    assert.strictEqual(dash.status, 200);
    const dashData = dash.body.data;
    assert.strictEqual(dashData.stats.farms, 1);
    assert.strictEqual(dashData.stats.totalAreaAcres, 4.5);
    assert.strictEqual(dashData.stats.reports, 1);
    assert.strictEqual(dashData.stats.unreadNotifications, 1);
    assert.strictEqual(dashData.farms[0].farm_name, 'East Canal Plot');
    assert.strictEqual(dashData.recentReports[0].report_code, 'RPT-2026-0001');
    assert.strictEqual(dashData.sampleTracking[0].sample_code, 'SMP-2026-0001');

    const reportId = dashData.recentReports[0].id;
    const reportDetail = await request(`/farmer/reports/${reportId}`, { token: rameshToken });
    assert.strictEqual(reportDetail.status, 200);
    assert.strictEqual(reportDetail.body.data.report.health_score, 78);
    assert.strictEqual(reportDetail.body.data.cropRecommendations.length, 2);
    assert.strictEqual(reportDetail.body.data.fertilizerGuidelines.length, 2);
    console.log('   PASS: Real database dashboard, reports, and sample tracking verified.');

    console.log('3. Testing farmer profile read & update...');
    const profileGet = await request('/farmer/profile', { token: rameshToken });
    assert.strictEqual(profileGet.status, 200);
    assert.strictEqual(profileGet.body.data.profile.district, 'Anand');

    const profileUpdate = await request('/farmer/profile', {
      method: 'PUT',
      token: rameshToken,
      body: {
        fullName: 'Ramesh K. Patel',
        phone: '9000000002',
        village: 'Kheda East',
        district: 'Anand',
        state: 'Gujarat',
        pincode: '388002',
        preferredLanguage: 'gu',
      },
    });
    assert.strictEqual(profileUpdate.status, 200);
    assert.strictEqual(profileUpdate.body.data.profile.full_name, 'Ramesh K. Patel');
    assert.strictEqual(profileUpdate.body.data.profile.preferred_language, 'gu');

    const dupPhoneProfile = await request('/farmer/profile', {
      method: 'PUT',
      token: rameshToken,
      body: {
        fullName: 'Ramesh K. Patel',
        phone: '9000000003', // Sunita's phone
        district: 'Anand',
        state: 'Gujarat',
      },
    });
    assert.strictEqual(dupPhoneProfile.status, 409);
    console.log('   PASS: Profile read, update, and duplicate phone protection verified.');

    console.log('4. Testing multiple farm CRUD operations...');
    const createFarm = await request('/farmer/farms', {
      method: 'POST',
      token: rameshToken,
      body: {
        farmName: 'West Drip Orchard',
        areaAcres: 6.25,
        village: 'Borsad',
        district: 'Anand',
        state: 'Gujarat',
        soilType: 'Black',
        irrigationType: 'Drip',
        previousCrop: 'Cotton',
      },
    });
    assert.strictEqual(createFarm.status, 201);
    const newFarmId = createFarm.body.data.farm.id;

    const dupFarm = await request('/farmer/farms', {
      method: 'POST',
      token: rameshToken,
      body: {
        farmName: 'West Drip Orchard',
        areaAcres: 2.0,
        district: 'Anand',
        state: 'Gujarat',
        soilType: 'Loamy',
        irrigationType: 'Canal',
      },
    });
    assert.strictEqual(dupFarm.status, 409);

    const invalidFarm = await request('/farmer/farms', {
      method: 'POST',
      token: rameshToken,
      body: {
        farmName: 'Bad Area Farm',
        areaAcres: -5,
        district: 'Anand',
        state: 'Gujarat',
        soilType: 'Loamy',
        irrigationType: 'Canal',
      },
    });
    assert.strictEqual(invalidFarm.status, 400);

    const listFarms = await request('/farmer/farms', { token: rameshToken });
    assert.strictEqual(listFarms.status, 200);
    assert.strictEqual(listFarms.body.data.farms.length, 2);

    const updateFarm = await request(`/farmer/farms/${newFarmId}`, {
      method: 'PUT',
      token: rameshToken,
      body: {
        farmName: 'West Drip Orchard Updated',
        areaAcres: 7.5,
        village: 'Borsad',
        district: 'Anand',
        state: 'Gujarat',
        soilType: 'Alluvial',
        irrigationType: 'Drip',
        previousCrop: 'Banana',
      },
    });
    assert.strictEqual(updateFarm.status, 200);
    assert.strictEqual(updateFarm.body.data.farm.farm_name, 'West Drip Orchard Updated');
    assert.strictEqual(Number(updateFarm.body.data.farm.area_acres), 7.5);
    console.log('   PASS: Farm create, duplicate check, validation, list, and update verified.');

    console.log('5. Testing cross-farmer ownership isolation...');
    const sunitaEditRamesh = await request(`/farmer/farms/${newFarmId}`, {
      method: 'PUT',
      token: sunitaToken,
      body: {
        farmName: 'Hijacked Farm',
        areaAcres: 1.0,
        district: 'Karnal',
        state: 'Haryana',
        soilType: 'Loamy',
        irrigationType: 'Rainfed',
      },
    });
    assert.strictEqual(sunitaEditRamesh.status, 404);

    const sunitaDeleteRamesh = await request(`/farmer/farms/${newFarmId}`, {
      method: 'DELETE',
      token: sunitaToken,
    });
    assert.strictEqual(sunitaDeleteRamesh.status, 404);

    const sunitaReportRamesh = await request(`/farmer/reports/${reportId}`, {
      token: sunitaToken,
    });
    assert.strictEqual(sunitaReportRamesh.status, 404);

    const notifId = dashData.notifications[0].id;
    const sunitaNotifRamesh = await request(`/farmer/notifications/${notifId}/read`, {
      method: 'PATCH',
      token: sunitaToken,
    });
    assert.strictEqual(sunitaNotifRamesh.status, 404);
    console.log('   PASS: Cross-farmer access to farms, reports, and notifications blocked (404).');

    console.log('6. Testing farm delete/archive and notifications mark-as-read...');
    const deleteUnlinked = await request(`/farmer/farms/${newFarmId}`, {
      method: 'DELETE',
      token: rameshToken,
    });
    assert.strictEqual(deleteUnlinked.status, 200);
    assert.strictEqual(deleteUnlinked.body.data.archived, false);

    const rameshOriginalFarmId = dashData.farms[0].id;
    const archiveLinked = await request(`/farmer/farms/${rameshOriginalFarmId}`, {
      method: 'DELETE',
      token: rameshToken,
    });
    assert.strictEqual(archiveLinked.status, 200);
    assert.strictEqual(archiveLinked.body.data.archived, true);

    const listAfterDelete = await request('/farmer/farms', { token: rameshToken });
    assert.strictEqual(listAfterDelete.body.data.farms.length, 0);

    const markRead = await request(`/farmer/notifications/${notifId}/read`, {
      method: 'PATCH',
      token: rameshToken,
    });
    assert.strictEqual(markRead.status, 200);
    assert.strictEqual(markRead.body.data.notification.is_read, true);

    const dashAfterRead = await request('/farmer/dashboard', { token: rameshToken });
    assert.strictEqual(dashAfterRead.body.data.stats.unreadNotifications, 0);
    console.log('   PASS: Farm delete/archive and notification read status verified.');

    console.log('\nAll Farmer Dashboard CRUD, data integrity, and RBAC tests passed!');
  } finally {
    server.close();
    await pool.end();
    await pgServer.stop();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runFarmerDashboardTests().catch((err) => {
  console.error('Farmer Dashboard test suite failed:', err);
  process.exit(1);
});
