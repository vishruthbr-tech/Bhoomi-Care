process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_chatbot_suite';
process.env.JWT_EXPIRES_IN = '1d';

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const EmbeddedPostgres = require('embedded-postgres').default;

async function runChatbotTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-soil-chatbot-'));
  const testPort = 5443;
  process.env.DB_HOST = 'localhost';
  process.env.DB_PORT = String(testPort);
  process.env.DB_NAME = 'smart_soil_chatbot_test';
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
  await pgServer.createDatabase('smart_soil_chatbot_test');

  const { pool } = require('../src/config/db');
  const app = require('../src/app');

  const schemaSql = fs.readFileSync(path.join(__dirname, '../database/schema.sql'), 'utf8');
  const seedSql = fs.readFileSync(path.join(__dirname, '../database/seed.sql'), 'utf8');
  await pool.query(schemaSql);
  await pool.query(seedSql);

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  async function request(endpoint, { method = 'POST', token, body } = {}) {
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
    const labToken = await loginAs('contact@greenleaflab.org');

    console.log('1. Testing English & Kannada responses for core soil & portal topics...');
    const topics = [
      { msg: 'What is soil pH?', expectedTopic: 'soil_ph' },
      { msg: 'Explain NPK values', expectedTopic: 'npk_values' },
      { msg: 'How do I read my soil report?', expectedTopic: 'soil_report' },
      { msg: 'What is the soil testing process?', expectedTopic: 'testing_process' },
      { msg: 'How to book an appointment?', expectedTopic: 'appointment_booking' },
      { msg: 'How to track my sample?', expectedTopic: 'sample_tracking' },
      { msg: 'How can I improve soil organic matter and fertility?', expectedTopic: 'soil_management' },
    ];

    for (const t of topics) {
      const enRes = await request('/chatbot/ask', {
        body: { message: t.msg, language: 'en' },
      });
      assert.strictEqual(enRes.status, 200);
      assert.strictEqual(enRes.body.data.topic, t.expectedTopic);
      assert.strictEqual(enRes.body.data.isFallback, false);
      assert(enRes.body.data.disclaimer.includes('General Guidance Only'));

      const knRes = await request('/chatbot/ask', {
        body: { message: t.msg, language: 'kn' },
      });
      assert.strictEqual(knRes.status, 200);
      assert.strictEqual(knRes.body.data.topic, t.expectedTopic);
      assert(/[\u0C80-\u0CFF]/.test(knRes.body.data.answer), `Expected Kannada text for ${t.expectedTopic}`);
    }
    console.log('   PASS: All 7 core topics answered in English and Kannada with disclaimers.');

    console.log('2. Testing voice/text navigation commands...');
    const navRes = await request('/chatbot/ask', {
      body: { message: 'Go to dashboard', language: 'en' },
    });
    assert.strictEqual(navRes.status, 200);
    assert.strictEqual(navRes.body.data.topic, 'navigation');
    assert.strictEqual(navRes.body.data.navigateTo, '/farmer/dashboard');
    console.log('   PASS: Navigation intent resolved cleanly.');

    console.log('3. Testing unsupported pesticide refusal & off-topic fallback responses...');
    const pesticideEn = await request('/chatbot/ask', {
      body: { message: 'Which pesticide spray dose should I use?', language: 'en' },
    });
    assert.strictEqual(pesticideEn.status, 200);
    assert.strictEqual(pesticideEn.body.data.isFallback, true);
    assert.strictEqual(pesticideEn.body.data.topic, 'unsupported_pesticide');
    assert.strictEqual(pesticideEn.body.data.adviceType, 'unsupported_redirect');

    const pesticideKn = await request('/chatbot/ask', {
      body: { message: 'ಕೀಟನಾಶಕ ಪ್ರಮಾಣ ಹೇಳಿ', language: 'kn' },
    });
    assert.strictEqual(pesticideKn.status, 200);
    assert.strictEqual(pesticideKn.body.data.topic, 'unsupported_pesticide');
    assert(/[\u0C80-\u0CFF]/.test(pesticideKn.body.data.answer));

    const offTopicEn = await request('/chatbot/ask', {
      body: { message: 'What is the capital of Mars?', language: 'en' },
    });
    assert.strictEqual(offTopicEn.status, 200);
    assert.strictEqual(offTopicEn.body.data.isFallback, true);
    assert.strictEqual(offTopicEn.body.data.topic, 'fallback');

    const offTopicKn = await request('/chatbot/ask', {
      body: { message: 'ಅನ್ಯಗ್ರಹದ ಹವಾಮಾನ ಹೇಗಿದೆ?', language: 'kn' },
    });
    assert.strictEqual(offTopicKn.status, 200);
    assert.strictEqual(offTopicKn.body.data.isFallback, true);
    assert.strictEqual(offTopicKn.body.data.topic, 'fallback');
    console.log('   PASS: Unsupported pesticide queries and off-topic fallbacks verified in EN & KN.');

    console.log('4. Testing private farmer record protection...');
    const guestTrack = await request('/chatbot/ask', {
      body: { message: 'How to track my sample?', language: 'en' },
    });
    assert.strictEqual(guestTrack.body.data.hasFarmerContext, false);
    assert(!guestTrack.body.data.answer.includes('registered farm'));

    const labTrack = await request('/chatbot/ask', {
      token: labToken,
      body: { message: 'How to track my sample?', language: 'en' },
    });
    assert.strictEqual(labTrack.body.data.hasFarmerContext, false);

    const farmerTrack = await request('/chatbot/ask', {
      token: rameshToken,
      body: { message: 'How to track my sample?', language: 'en' },
    });
    assert.strictEqual(farmerTrack.body.data.hasFarmerContext, true);
    assert(farmerTrack.body.data.answer.includes('1 registered farm(s)'));
    console.log('   PASS: Private farmer context strictly isolated to authenticated farmer.');

    console.log('\nAll Agricultural Chatbot, Voice Navigation, Fallback & Privacy tests passed!');
  } finally {
    server.close();
    await pool.end();
    await pgServer.stop();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runChatbotTests().catch((err) => {
  console.error('Chatbot test suite failed:', err);
  process.exit(1);
});
