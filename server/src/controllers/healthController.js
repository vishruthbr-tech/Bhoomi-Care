const { testConnection } = require('../config/db');

/**
 * Reports API and PostgreSQL connectivity status.
 */
async function getHealth(req, res) {
  const dbStatus = await testConnection();

  res.status(200).json({
    success: true,
    message: 'Smart Soil API is running',
    data: {
      service: 'smart-soil-server',
      environment: process.env.NODE_ENV || 'development',
      database: dbStatus,
    },
  });
}

module.exports = { getHealth };

