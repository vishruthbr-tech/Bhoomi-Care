process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_auth_suite';
process.env.JWT_EXPIRES_IN = '1d';

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const EmbeddedPostgres = require('embedded-postgres').default;

async function runAuthTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-soil-auth-'));
  const testPort = 5433;
  process.env.DB_HOST = 'localhost';
  process.env.DB_PORT = String(testPort);
  process.env.DB_NAME = 'smart_soil_auth_test';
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
  await pgServer.createDatabase('smart_soil_auth_test');

  const { pool } = require('../src/config/db');
  const app = require('../src/app');

  const schemaSql = fs.readFileSync(path.join(__dirname, '../database/schema.sql'), 'utf8');
  const seedSql = fs.readFileSync(path.join(__dirname, '../database/seed.sql'), 'utf8');
  await pool.query(schemaSql);
  await pool.query(seedSql);

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;
  const uploadedFilesToCleanup = [];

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

  try {
    console.log('1. Testing open public Farmer registration...');
    const farmerReg = await request('/auth/register', {
      method: 'POST',
      body: {
        role: 'farmer',
        fullName: 'Vikram Singh',
        email: 'vikram.farmer@smartsoil.org',
        phone: '9876543210',
        password: 'Password@123',
        district: 'Anand',
        state: 'Gujarat',
      },
    });
    assert.strictEqual(farmerReg.status, 201);
    assert.strictEqual(farmerReg.body.data.user.role, 'farmer');
    const farmerToken = farmerReg.body.data.token;
    console.log('   PASS: Farmer registered directly.');

    console.log('2. Testing duplicate email/phone prevention & admin/lab block on /register...');
    const dupEmail = await request('/auth/register', {
      method: 'POST',
      body: {
        role: 'farmer',
        fullName: 'Duplicate Email',
        email: 'vikram.farmer@smartsoil.org',
        phone: '9876543299',
        password: 'Password@123',
        district: 'Anand',
        state: 'Gujarat',
      },
    });
    assert.strictEqual(dupEmail.status, 409);

    const dupPhone = await request('/auth/register', {
      method: 'POST',
      body: {
        role: 'farmer',
        fullName: 'Duplicate Phone',
        email: 'other.farmer@smartsoil.org',
        phone: '9876543210',
        password: 'Password@123',
        district: 'Anand',
        state: 'Gujarat',
      },
    });
    assert.strictEqual(dupPhone.status, 409);

    const adminReg = await request('/auth/register', {
      method: 'POST',
      body: {
        role: 'admin',
        fullName: 'Fake Admin',
        email: 'fake.admin@smartsoil.org',
        phone: '9111111111',
        password: 'Password@123',
        district: 'Delhi',
        state: 'Delhi',
      },
    });
    assert.strictEqual(adminReg.status, 403);

    const labOnRegister = await request('/auth/register', {
      method: 'POST',
      body: {
        role: 'lab',
        fullName: 'Lab Shortcut',
        email: 'shortcut.lab@smartsoil.org',
        phone: '9111111112',
        password: 'Password@123',
        district: 'Anand',
        state: 'Gujarat',
      },
    });
    assert.strictEqual(labOnRegister.status, 400);
    console.log('   PASS: Duplicates rejected (409), Admin blocked (403), Lab directed to application (400).');

    console.log('3. Testing separate Laboratory Application (requires supporting document)...');
    const missingDocForm = new FormData();
    missingDocForm.append('fullName', 'Meera Nair');
    missingDocForm.append('email', 'meera.lab@smartsoil.org');
    missingDocForm.append('phone', '9876500001');
    missingDocForm.append('password', 'Password@123');
    missingDocForm.append('labName', 'Kisan Soil Diagnostics');
    missingDocForm.append('licenseNumber', 'LIC-KL-2026-900');
    missingDocForm.append('address', 'MG Road, Thrissur');
    missingDocForm.append('district', 'Thrissur');
    missingDocForm.append('state', 'Kerala');

    const missingDocRes = await fetch(`${baseUrl}/auth/lab-application`, {
      method: 'POST',
      body: missingDocForm,
    });
    assert.strictEqual(missingDocRes.status, 400);

    const validLabForm = new FormData();
    validLabForm.append('fullName', 'Meera Nair');
    validLabForm.append('email', 'meera.lab@smartsoil.org');
    validLabForm.append('phone', '9876500001');
    validLabForm.append('password', 'Password@123');
    validLabForm.append('labName', 'Kisan Soil Diagnostics');
    validLabForm.append('licenseNumber', 'LIC-KL-2026-900');
    validLabForm.append('address', 'MG Road, Thrissur');
    validLabForm.append('district', 'Thrissur');
    validLabForm.append('state', 'Kerala');
    validLabForm.append('dailyCapacity', '20');
    validLabForm.append('baseFee', '300');
    validLabForm.append(
      'supportingDocument',
      new Blob(['%PDF-1.4 Sample Accreditation Certificate'], { type: 'application/pdf' }),
      'accreditation.pdf'
    );

    const labAppRes = await fetch(`${baseUrl}/auth/lab-application`, {
      method: 'POST',
      body: validLabForm,
    });
    const labAppJson = await labAppRes.json();
    assert.strictEqual(labAppRes.status, 201);
    assert.strictEqual(labAppJson.data.user.role, 'lab');
    assert.strictEqual(labAppJson.data.user.verificationStatus, 'pending');
    assert(labAppJson.data.user.accreditationDocUrl.startsWith('/uploads/'));
    uploadedFilesToCleanup.push(
      path.join(__dirname, '..', labAppJson.data.user.accreditationDocUrl)
    );

    const labToken = labAppJson.data.token;
    const newLabId = labAppJson.data.user.labId;
    console.log('   PASS: Laboratory application stored with PENDING status and supporting document.');

    console.log('4. Testing unapproved (PENDING) Lab blocking & cross-role authorization...');
    const unauth = await request('/farmer/dashboard');
    assert.strictEqual(unauth.status, 401);

    const farmerToAdmin = await request('/admin/dashboard', { token: farmerToken });
    assert.strictEqual(farmerToAdmin.status, 403);

    const pendingLabAppts = await request('/lab/appointments', { token: labToken });
    assert.strictEqual(pendingLabAppts.status, 403);

    const pendingLabResults = await request('/lab/results', { method: 'POST', token: labToken });
    assert.strictEqual(pendingLabResults.status, 403);

    const pendingLabReports = await request('/lab/reports', { method: 'POST', token: labToken });
    assert.strictEqual(pendingLabReports.status, 403);
    console.log('   PASS: Pending lab blocked (403) from appointments, results, and reports.');

    console.log('5. Testing Admin review, approval, and unlocked Lab management...');
    const adminLogin = await request('/auth/login', {
      method: 'POST',
      body: { identifier: 'admin@smartsoil.org', password: 'Password@123' },
    });
    assert.strictEqual(adminLogin.status, 200);
    const adminToken = adminLogin.body.data.token;

    const adminDash = await request('/admin/dashboard', { token: adminToken });
    assert.strictEqual(adminDash.status, 200);
    assert(adminDash.body.data.laboratories.some((l) => l.id === newLabId && l.accreditation_doc_url));

    const approveLab = await request(`/admin/labs/${newLabId}/verify`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'approved' },
    });
    assert.strictEqual(approveLab.status, 200);

    const approvedAppts = await request('/lab/appointments', { token: labToken });
    assert.strictEqual(approvedAppts.status, 200);

    const approvedResults = await request('/lab/results', { method: 'POST', token: labToken });
    assert.strictEqual(approvedResults.status, 200);

    const approvedReports = await request('/lab/reports', { method: 'POST', token: labToken });
    assert.strictEqual(approvedReports.status, 200);
    console.log('   PASS: Admin approved lab; appointments, results, and reports unlocked.');

    console.log('6. Testing Forgot-Password, Reset-Password, and Logout...');
    const forgotRes = await request('/auth/forgot-password', {
      method: 'POST',
      body: { email: 'vikram.farmer@smartsoil.org' },
    });
    assert.strictEqual(forgotRes.status, 200);
    const resetToken = forgotRes.body.data.devResetToken;

    const resetRes = await request('/auth/reset-password', {
      method: 'POST',
      body: { token: resetToken, newPassword: 'NewPassword@456' },
    });
    assert.strictEqual(resetRes.status, 200);

    const newPassLogin = await request('/auth/login', {
      method: 'POST',
      body: { identifier: 'vikram.farmer@smartsoil.org', password: 'NewPassword@456' },
    });
    assert.strictEqual(newPassLogin.status, 200);

    const logoutRes = await request('/auth/logout', {
      method: 'POST',
      token: newPassLogin.body.data.token,
    });
    assert.strictEqual(logoutRes.status, 200);
    console.log('   PASS: Password reset and logout verified.');

    console.log('\nAll registration, lab application, approval, and RBAC tests passed!');
  } finally {
    server.close();
    await pool.end();
    await pgServer.stop();
    fs.rmSync(tmpDir, { recursive: true, force: true });
    for (const filePath of uploadedFilesToCleanup) {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
  }
}

runAuthTests().catch((err) => {
  console.error('Auth test suite failed:', err);
  process.exit(1);
});
