require('dotenv').config();
const fs = require('fs');
const path = require('path');
const EmbeddedPostgres = require('embedded-postgres').default;
const { Pool } = require('pg');

async function startDevDatabase() {
  const dataDir = path.join(__dirname, '../../.pgdata');
  const dbPort = Number(process.env.DB_PORT) || 5432;
  const dbName = process.env.DB_NAME || 'smart_soil_dev';
  const dbUser = process.env.DB_USER || 'postgres';
  const dbPassword = process.env.DB_PASSWORD || 'postgres';

  const pgServer = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: dbUser,
    password: dbPassword,
    port: dbPort,
    persistent: true,
  });

  if (!fs.existsSync(path.join(dataDir, 'PG_VERSION'))) {
    console.log('Initialising local PostgreSQL data directory...');
    await pgServer.initialise();
  }

  await pgServer.start();
  console.log(`PostgreSQL listening on localhost:${dbPort}`);

  try {
    await pgServer.createDatabase(dbName);
    console.log(`Created database "${dbName}".`);
  } catch (_err) {
    // Database already exists
  }

  const pool = new Pool({
    host: 'localhost',
    port: dbPort,
    database: dbName,
    user: dbUser,
    password: dbPassword,
  });

  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  const seedSql = fs.readFileSync(path.join(__dirname, 'seed.sql'), 'utf8');
  await pool.query(schemaSql);
  await pool.query(seedSql);
  await pool.end();
  console.log(`Schema and seed data applied to "${dbName}".`);

  const shutdown = async () => {
    await pgServer.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startDevDatabase().catch((err) => {
  console.error('Failed to start local PostgreSQL:', err);
  process.exit(1);
});
