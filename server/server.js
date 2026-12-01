require('dotenv').config();
const app = require('./src/app');
const { testConnection } = require('./src/config/db');

const PORT = Number(process.env.PORT) || 5001;

async function startServer() {
  const dbStatus = await testConnection();
  if (dbStatus.connected) {
    console.log(`PostgreSQL connected (server time: ${dbStatus.timestamp})`);
  } else {
    console.warn(`PostgreSQL not connected yet: ${dbStatus.error}`);
  }

  app.listen(PORT, () => {
    console.log(`Smart Soil server listening on http://localhost:${PORT}`);
  });
}

startServer();
