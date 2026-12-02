process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_recommendations_suite';
process.env.JWT_EXPIRES_IN = '1d';

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const EmbeddedPostgres = require('embedded-postgres').default;

async function runRecommendationTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-soil-rec-'));
  const testPort = 5441;
  process.env.DB_HOST = 'localhost';
  process.env.DB_PORT = String(testPort);
  process.env.DB_NAME = 'smart_soil_rec_test';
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
  await pgServer.createDatabase('smart_soil_rec_test');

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

    console.log('1. Testing crop catalog & expert-rule recommendation generation...');
    const catalogRes = await request('/recommendations/catalog');
    assert.strictEqual(catalogRes.status, 200);
    assert(catalogRes.body.data.crops.length >= 10);

    const genRes = await request('/recommendations/generate', {
      method: 'POST',
      token: rameshToken,
      body: {
        farmId: rameshFarmId,
        ph: 6.85,
        nitrogen: 260,
        phosphorus: 24,
        potassium: 190,
        soilType: 'Alluvial',
        irrigationType: 'Canal',
        season: 'Rabi',
        district: 'Anand',
        state: 'Gujarat',
        cropPreferences: ['Wheat'],
      },
    });
    assert.strictEqual(genRes.status, 200);
    const advisory = genRes.body.data.advisory;
    assert(advisory.advisoryDisclaimer.includes('Advisory Notice'));
    assert(advisory.recommendedCrops.length > 0);
    assert.strictEqual(advisory.recommendedCrops[0].cropName, 'Wheat');
    assert.strictEqual(advisory.recommendedCrops[0].isPreferredMatch, true);
    assert(advisory.recommendedCrops[0].rationale.length > 10);
    assert(advisory.recommendedCrops[0].agriculturalGuidance.length > 10);
    console.log('   PASS: Wheat ranked top with suitability conditions, rationale & disclaimer.');

    console.log('2. Testing soil-management suggestions & input validation...');
    const acidicRes = await request('/recommendations/generate', {
      method: 'POST',
      token: rameshToken,
      body: {
        ph: 5.0,
        nitrogen: 180,
        phosphorus: 10,
        potassium: 100,
        soilType: 'Red',
        irrigationType: 'Rainfed',
        season: 'Kharif',
      },
    });
    assert.strictEqual(acidicRes.status, 200);
    const areas = acidicRes.body.data.advisory.soilManagementSuggestions.map((s) => s.area);
    assert(areas.includes('Soil Acidity (pH)'));
    assert(areas.includes('Nitrogen (N)'));
    assert(areas.includes('Phosphorus (P)'));
    assert(areas.includes('Potassium (K)'));

    const invalidPh = await request('/recommendations/generate', {
      method: 'POST',
      token: rameshToken,
      body: {
        ph: 16,
        nitrogen: 200,
        phosphorus: 20,
        potassium: 150,
        soilType: 'Loamy',
        season: 'Rabi',
      },
    });
    assert.strictEqual(invalidPh.status, 400);
    console.log('   PASS: Soil-management suggestions and pH validation verified.');

    console.log('3. Testing save, list & delete recommendations + permissions...');
    const saveRes = await request('/recommendations/save', {
      method: 'POST',
      token: rameshToken,
      body: {
        farmId: rameshFarmId,
        title: 'Rabi Advisory — East Canal Plot',
        inputs: advisory.inputs,
        recommendedCrops: advisory.recommendedCrops,
        soilManagementSuggestions: advisory.soilManagementSuggestions,
        advisoryDisclaimer: advisory.advisoryDisclaimer,
      },
    });
    assert.strictEqual(saveRes.status, 201);
    const savedId = saveRes.body.data.savedRecommendation.id;

    const listRes = await request('/recommendations/saved', { token: rameshToken });
    assert.strictEqual(listRes.status, 200);
    assert.strictEqual(listRes.body.data.savedRecommendations.length, 1);

    // Cross-farmer isolation & role checks
    const sunitaDelete = await request(`/recommendations/saved/${savedId}`, {
      method: 'DELETE',
      token: sunitaToken,
    });
    assert.strictEqual(sunitaDelete.status, 404);

    const labBlocked = await request('/recommendations/saved', { token: labToken });
    assert.strictEqual(labBlocked.status, 403);

    const rameshDelete = await request(`/recommendations/saved/${savedId}`, {
      method: 'DELETE',
      token: rameshToken,
    });
    assert.strictEqual(rameshDelete.status, 200);
    console.log('   PASS: Save, list, delete, and cross-farmer/role isolation verified.');

    console.log('\nAll Smart Crop Recommendation tests passed!');
  } finally {
    server.close();
    await pool.end();
    await pgServer.stop();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runRecommendationTests().catch((err) => {
  console.error('Recommendation test suite failed:', err);
  process.exit(1);
});
