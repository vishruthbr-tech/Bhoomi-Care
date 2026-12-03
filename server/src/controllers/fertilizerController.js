const { pool } = require('../config/db');
const {
  AREA_CONVERSION_TO_HECTARES,
  CROP_FERTILIZER_GUIDELINES,
  calculateFertilizerPlan,
} = require('../services/fertilizerCalculatorService');

/**
 * GET /api/v1/fertilizer/guidelines
 * Returns configurable, source-documented crop NPK baselines and supported area units.
 */
function getGuidelines(_req, res) {
  const crops = Object.entries(CROP_FERTILIZER_GUIDELINES).map(([cropName, g]) => ({
    cropName,
    baseN_kgHa: g.baseN_kgHa,
    baseP2O5_kgHa: g.baseP2O5_kgHa,
    baseK2O_kgHa: g.baseK2O_kgHa,
    source: g.source,
    timingNote: g.timingNote,
  }));

  const units = Object.entries(AREA_CONVERSION_TO_HECTARES).map(([unit, u]) => ({
    unit,
    factorToHectares: u.factor,
    label: u.label,
  }));

  return res.status(200).json({
    success: true,
    data: { crops, units },
  });
}

/**
 * POST /api/v1/fertilizer/calculate (Farmer only)
 * Calculates nutrient requirements and fertilizer options from either a verified
 * soil report (reportId) or manually entered laboratory values.
 */
async function calculatePlan(req, res, next) {
  try {
    const {
      farmId = null,
      reportId = null,
      cropName,
      areaValue,
      areaUnit = 'acres',
      nitrogen,
      phosphorus,
      potassium,
      ph = null,
    } = req.body;

    let resolvedN = nitrogen;
    let resolvedP = phosphorus;
    let resolvedK = potassium;
    let resolvedPh = ph;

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
        `SELECT sr.nitrogen, sr.phosphorus, sr.potassium, sr.ph, sr.result_status
         FROM soil_reports r
         JOIN appointments a ON a.id = r.appointment_id
         JOIN soil_results sr ON sr.id = r.result_id
         WHERE r.id = $1 AND a.farmer_id = $2`,
        [Number(reportId), req.user.farmerId]
      );
      if (repRes.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Selected soil report not found.' });
      }
      const rep = repRes.rows[0];
      if (!['verified', 'published'].includes(rep.result_status)) {
        return res.status(400).json({
          success: false,
          message: 'Only verified laboratory results can be used for fertilizer calculation.',
        });
      }
      resolvedN = rep.nitrogen;
      resolvedP = rep.phosphorus;
      resolvedK = rep.potassium;
      resolvedPh = rep.ph;
    }

    if (resolvedN === undefined || resolvedP === undefined || resolvedK === undefined ||
        resolvedN === '' || resolvedP === '' || resolvedK === '') {
      return res.status(400).json({
        success: false,
        message: 'Nitrogen, Phosphorus, and Potassium values (or a verified soil report) are required.',
      });
    }

    const plan = calculateFertilizerPlan({
      cropName,
      areaValue,
      areaUnit,
      nitrogen: resolvedN,
      phosphorus: resolvedP,
      potassium: resolvedK,
      ph: resolvedPh,
    });

    return res.status(200).json({
      success: true,
      data: {
        farmId: farmId ? Number(farmId) : null,
        reportId: reportId ? Number(reportId) : null,
        ...plan,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/v1/fertilizer/history (Farmer only)
 */
async function saveCalculationHistory(req, res, next) {
  try {
    const {
      farmId = null,
      reportId = null,
      laboratoryMeasurements,
      calculatedGuidance,
      verificationDisclaimer,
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
      `INSERT INTO fertilizer_calculations (
         farmer_id, farm_id, report_id, crop_name, area_value, area_unit, area_hectares,
         laboratory_measurements, calculated_guidance, verification_disclaimer
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10)
       RETURNING *`,
      [
        req.user.farmerId,
        farmId ? Number(farmId) : null,
        reportId ? Number(reportId) : null,
        calculatedGuidance.cropName,
        Number(calculatedGuidance.areaValue),
        calculatedGuidance.areaUnit,
        Number(calculatedGuidance.areaHectares),
        JSON.stringify(laboratoryMeasurements),
        JSON.stringify(calculatedGuidance),
        verificationDisclaimer,
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Fertilizer calculation saved to history.',
      data: { calculation: result.rows[0] },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/fertilizer/history (Farmer only)
 */
async function listCalculationHistory(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT fc.*, fm.farm_name, r.report_code
       FROM fertilizer_calculations fc
       LEFT JOIN farms fm ON fm.id = fc.farm_id
       LEFT JOIN soil_reports r ON r.id = fc.report_id
       WHERE fc.farmer_id = $1
       ORDER BY fc.created_at DESC`,
      [req.user.farmerId]
    );

    return res.status(200).json({
      success: true,
      data: { history: result.rows },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/v1/fertilizer/history/:id (Farmer only, own records)
 */
async function deleteCalculationHistory(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid calculation ID.' });
    }

    const del = await pool.query(
      `DELETE FROM fertilizer_calculations WHERE id = $1 AND farmer_id = $2 RETURNING id`,
      [id, req.user.farmerId]
    );

    if (del.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Calculation record not found.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Calculation removed from history.',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getGuidelines,
  calculatePlan,
  saveCalculationHistory,
  listCalculationHistory,
  deleteCalculationHistory,
};
