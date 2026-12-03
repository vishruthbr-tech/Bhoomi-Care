const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { answerChatbotQuery } = require('../services/chatbotService');

/**
 * Loads aggregate counts ONLY if the request carries a valid Farmer JWT.
 * Unauthenticated users, invalid tokens, and non-farmer roles receive null.
 */
async function resolveOptionalFarmerContext(req) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.slice(7).trim();
    if (!token) return null;

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded || decoded.role !== 'farmer') return null;

    const farmerRes = await pool.query(
      `SELECT f.id AS farmer_id
       FROM farmers f
       JOIN users u ON u.id = f.user_id
       WHERE u.id = $1 AND u.is_active = TRUE`,
      [decoded.userId]
    );
    if (farmerRes.rows.length === 0) return null;

    const farmerId = farmerRes.rows[0].farmer_id;
    const countsRes = await pool.query(
      `SELECT
         (SELECT COUNT(*)::int FROM farms WHERE farmer_id = $1 AND is_archived = FALSE) AS farms_count,
         (SELECT COUNT(*)::int FROM soil_reports r JOIN appointments a ON a.id = r.appointment_id WHERE a.farmer_id = $1) AS reports_count`,
      [farmerId]
    );

    return {
      farmsCount: countsRes.rows[0].farms_count,
      reportsCount: countsRes.rows[0].reports_count,
    };
  } catch (_err) {
    return null;
  }
}

/**
 * POST /api/v1/chatbot/ask
 */
async function askChatbot(req, res, next) {
  try {
    const { message, language = 'en' } = req.body;
    const farmerContext = await resolveOptionalFarmerContext(req);
    const reply = answerChatbotQuery({ message, language, farmerContext });

    return res.status(200).json({
      success: true,
      data: {
        ...reply,
        hasFarmerContext: Boolean(farmerContext),
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  askChatbot,
};
