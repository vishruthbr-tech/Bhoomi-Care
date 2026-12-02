const { pool } = require('../config/db');
const {
  CROP_KNOWLEDGE_BASE,
  generateCropRecommendations,
} = require('../services/cropRecommendationService');

/**
 * GET /api/v1/recommendations/catalog
 * Returns the list of supported crops and seasons in the expert knowledge base.
 */
function getCropCatalog(_req, res) {
  return res.status(200).json({
    success: true,
    data: {
      crops: CROP_KNOWLEDGE_BASE.map((c) => ({
        cropName: c.cropName,
        seasons: c.seasons,
      })),
    },
  });
}

/**
 * POST /api/v1/recommendations/generate (Farmer only)
 * Evaluates soil parameters, farm location, season, irrigation, and preferences.
 */
async function generateAdvisory(req, res, next) {
  try {
    const {
      farmId = null,
      reportId = null,
      ph,
      nitrogen,
      phosphorus,
      potassium,
      organicCarbon = null,
      ec = null,
      soilType = 'Loamy',
      irrigationType = 'Rainfed',
      season = 'Kharif',
      district = '',
      state = '',
      cropPreferences = [],
    } = req.body;

    if (farmId) {
      const farmRes = await pool.query(
        `SELECT id FROM farms WHERE id = $1 AND farmer_id = $2 AND is_archived = FALSE`,
        [Number(farmId), req.user.farmerId]
      );
      if (farmRes.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Selected farm not found.' });
      }
    }

    if (reportId) {
      const repRes = await pool.query(
        `SELECT r.id
         FROM soil_reports r
         JOIN appointments a ON a.id = r.appointment_id
         WHERE r.id = $1 AND a.farmer_id = $2`,
        [Number(reportId), req.user.farmerId]
      );
      if (repRes.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Selected report not found.' });
      }
    }

    const advisory = generateCropRecommendations({
      ph,
      nitrogen,
      phosphorus,
      potassium,
      organicCarbon,
      ec,
      soilType,
      irrigationType,
      season,
      district,
      state,
      cropPreferences,
    });

    return res.status(200).json({
      success: true,
      data: {
        farmId: farmId ? Number(farmId) : null,
        reportId: reportId ? Number(reportId) : null,
        advisory,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/v1/recommendations/save (Farmer only)
 */
async function saveAdvisory(req, res, next) {
  try {
    const {
      farmId = null,
      reportId = null,
      title,
      inputs,
      recommendedCrops,
      soilManagementSuggestions,
      advisoryDisclaimer,
    } = req.body;

    if (farmId) {
      const farmRes = await pool.query(
        `SELECT id FROM farms WHERE id = $1 AND farmer_id = $2 AND is_archived = FALSE`,
        [Number(farmId), req.user.farmerId]
      );
      if (farmRes.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Selected farm not found.' });
      }
    }

    const result = await pool.query(
      `INSERT INTO saved_crop_recommendations (
         farmer_id, farm_id, report_id, title, inputs,
         recommended_crops, soil_management_suggestions, advisory_disclaimer
       )
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8)
       RETURNING *`,
      [
        req.user.farmerId,
        farmId ? Number(farmId) : null,
        reportId ? Number(reportId) : null,
        title.trim(),
        JSON.stringify(inputs),
        JSON.stringify(recommendedCrops),
        JSON.stringify(soilManagementSuggestions),
        advisoryDisclaimer,
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Crop recommendation saved to your dashboard.',
      data: { savedRecommendation: result.rows[0] },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/recommendations/saved (Farmer only)
 */
async function listSavedAdvisories(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT s.*, fm.farm_name
       FROM saved_crop_recommendations s
       LEFT JOIN farms fm ON fm.id = s.farm_id
       WHERE s.farmer_id = $1
       ORDER BY s.created_at DESC`,
      [req.user.farmerId]
    );

    return res.status(200).json({
      success: true,
      data: { savedRecommendations: result.rows },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/v1/recommendations/saved/:id (Farmer only, own records)
 */
async function deleteSavedAdvisory(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid saved recommendation ID.' });
    }

    const del = await pool.query(
      `DELETE FROM saved_crop_recommendations WHERE id = $1 AND farmer_id = $2 RETURNING id`,
      [id, req.user.farmerId]
    );

    if (del.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Saved recommendation not found.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Saved recommendation removed.',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getCropCatalog,
  generateAdvisory,
  saveAdvisory,
  listSavedAdvisories,
  deleteSavedAdvisory,
};
