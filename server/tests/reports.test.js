process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_reports_suite';
process.env.JWT_EXPIRES_IN = '1d';

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const EmbeddedPostgres = require('embedded-postgres').default;

async function runReportTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-soil-reports-'));
  const testPort = 5439;
  process.env.DB_HOST = 'localhost';
  process.env.DB_PORT = String(testPort);
  process.env.DB_NAME = 'smart_soil_reports_test';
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
  await pgServer.createDatabase('smart_soil_reports_test');

  const { pool } = require('../src/config/db');
  const app = require('../src/app');

  const schemaSql = fs.readFileSync(path.join(__dirname, '../database/schema.sql'), 'utf8');
  const seedSql = fs.readFileSync(path.join(__dirname, '../database/seed.sql'), 'utf8');
  await pool.query(schemaSql);
  await pool.query(seedSql);

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  async function requestJson(endpoint, { method = 'GET', token, body } = {}) {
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
    const res = await requestJson('/auth/login', {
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
    const agriCareToken = await loginAs('info@agricarelab.org');
    const adminToken = await loginAs('admin@smartsoil.org');

    const rameshDash = await requestJson('/farmer/dashboard', { token: rameshToken });
    const reportId = rameshDash.body.data.recentReports[0].id;

    console.log('1. Testing online report preview content & interpretations...');
    const preview = await requestJson(`/reports/${reportId}`, { token: rameshToken });
    assert.strictEqual(preview.status, 200);
    const { report, parameters, cropRecommendations, fertilizerGuidelines } = preview.body.data;

    assert.strictEqual(report.report_code, 'RPT-2026-0001');
    assert.strictEqual(report.farmer_name, 'Ramesh Patel');
    assert.strictEqual(report.farm_name, 'East Canal Plot');
    assert.strictEqual(report.sample_code, 'SMP-2026-0001');
    assert.strictEqual(report.lab_name, 'GreenLeaf Soil Testing Center');
    assert.strictEqual(report.tested_by, 'Kiran Shah (Senior Lab Analyst)');
    assert(report.verified_by, 'verified_by should be present');
    assert(report.qrDataUrl.startsWith('data:image/png;base64,'));
    assert(parameters.length >= 6);
    assert(parameters.every((p) => p.unit && p.referenceRange && p.interpretation));
    assert.strictEqual(cropRecommendations.length, 2);
    assert.strictEqual(fertilizerGuidelines.length, 2);
    console.log('   PASS: All 11 required report sections, QR code, units, ranges & interpretations verified.');

    console.log('2. Testing professional PDF generation & download...');
    const pdfRes = await fetch(`${baseUrl}/reports/${reportId}/pdf`, {
      headers: { Authorization: `Bearer ${rameshToken}` },
    });
    assert.strictEqual(pdfRes.status, 200);
    assert.strictEqual(pdfRes.headers.get('content-type'), 'application/pdf');
    assert(
      pdfRes.headers.get('content-disposition').includes('Soil-Report-RPT-2026-0001.pdf')
    );
    const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
    assert(pdfBuf.subarray(0, 5).toString('ascii') === '%PDF-', 'Response must be a valid PDF');
    assert(pdfBuf.length > 1500, 'Generated PDF should contain full report content');
    console.log(`   PASS: Generated valid PDF (${pdfBuf.length} bytes) with attachment headers.`);

    console.log('3. Testing report authorization & cross-account isolation...');
    const unauthPreview = await requestJson(`/reports/${reportId}`);
    assert.strictEqual(unauthPreview.status, 401);

    const unauthPdf = await fetch(`${baseUrl}/reports/${reportId}/pdf`);
    assert.strictEqual(unauthPdf.status, 401);

    const sunitaPreview = await requestJson(`/reports/${reportId}`, { token: sunitaToken });
    assert.strictEqual(sunitaPreview.status, 404);

    const sunitaPdf = await fetch(`${baseUrl}/reports/${reportId}/pdf`, {
      headers: { Authorization: `Bearer ${sunitaToken}` },
    });
    assert.strictEqual(sunitaPdf.status, 404);

    const otherLabPreview = await requestJson(`/reports/${reportId}`, { token: agriCareToken });
    assert.strictEqual(otherLabPreview.status, 404);

    const greenLabPreview = await requestJson(`/reports/${reportId}`, { token: greenLeafToken });
    assert.strictEqual(greenLabPreview.status, 200);

    const adminPreview = await requestJson(`/reports/${reportId}`, { token: adminToken });
    assert.strictEqual(adminPreview.status, 200);
    console.log('   PASS: Unauthenticated (401), other farmers (404), and other labs (404) blocked.');

    console.log('4. Testing verified-results-only enforcement...');
    await pool.query(`UPDATE soil_results SET result_status = 'draft'`);
    const draftBlocked = await requestJson(`/reports/${reportId}`, { token: rameshToken });
    assert.strictEqual(draftBlocked.status, 400);
    console.log('   PASS: Report access blocked (400) when underlying results are unverified.');

    console.log('\nAll Digital Soil Report, PDF Generation, and Authorization tests passed!');
  } finally {
    server.close();
    await pool.end();
    await pgServer.stop();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runReportTests().catch((err) => {
  console.error('Report test suite failed:', err);
  process.exit(1);
});
