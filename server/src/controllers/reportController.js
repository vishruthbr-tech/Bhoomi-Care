const { pool } = require('../config/db');
const {
  interpretSoilParameters,
  generateReportQr,
  generateSoilReportPdfBuffer,
} = require('../services/reportService');

/**
 * Loads full report data and enforces strict ownership/role access control.
 * Ensures reports only expose verified/published laboratory results.
 */
async function loadAuthorizedReport(reportId, user) {
  const reportRes = await pool.query(
    `SELECT r.id, r.report_code, r.health_score, r.overall_status, r.lab_remarks,
            r.report_pdf_url, r.published_at, r.lab_id,
            a.id AS appointment_id, a.booking_code, a.test_package, a.farmer_id,
            to_char(a.appointment_date, 'YYYY-MM-DD') AS appointment_date,
            fm.farm_name, fm.area_acres, fm.soil_type, fm.irrigation_type, fm.previous_crop,
            fm.district, fm.state,
            u.full_name AS farmer_name, u.email AS farmer_email, u.phone AS farmer_phone,
            f.village AS farmer_village, f.district AS farmer_district, f.state AS farmer_state,
            l.lab_name, l.license_number, l.address AS lab_address,
            l.district AS lab_district, l.state AS lab_state, l.contact_phone AS lab_phone,
            ss.sample_code, ss.collected_at, ss.received_at, ss.sample_condition,
            sr.tested_by, sr.verified_by, sr.verified_at, sr.result_status,
            sr.ph, sr.ec, sr.organic_carbon, sr.nitrogen, sr.phosphorus, sr.potassium,
            sr.sulphur, sr.zinc, sr.iron, sr.boron, sr.additional_parameters, sr.tested_at
     FROM soil_reports r
     JOIN appointments a ON a.id = r.appointment_id
     JOIN farms fm ON fm.id = r.farm_id
     JOIN farmers f ON f.id = a.farmer_id
     JOIN users u ON u.id = f.user_id
     JOIN laboratories l ON l.id = r.lab_id
     JOIN soil_samples ss ON ss.appointment_id = a.id
     JOIN soil_results sr ON sr.id = r.result_id
     WHERE r.id = $1`,
    [reportId]
  );

  if (reportRes.rows.length === 0) {
    return { status: 404, message: 'Soil report not found.' };
  }

  const report = reportRes.rows[0];

  // Role-based ownership enforcement
  if (user.role === 'farmer' && report.farmer_id !== user.farmerId) {
    return { status: 404, message: 'Soil report not found.' };
  }
  if (user.role === 'lab' && report.lab_id !== user.labId) {
    return { status: 404, message: 'Soil report not found.' };
  }

  // Enforce verified-results-only rule
  if (!['verified', 'published'].includes(report.result_status)) {
    return {
      status: 400,
      message: 'Soil report cannot be accessed because laboratory results are not verified.',
    };
  }

  const [cropsRes, fertilizersRes, qr] = await Promise.all([
    pool.query(
      `SELECT id, crop_name, season, suitability_score, suitability_level, rationale
       FROM crop_recommendations
       WHERE report_id = $1
       ORDER BY suitability_score DESC`,
      [reportId]
    ),
    pool.query(
      `SELECT id, nutrient_or_amendment, current_level, recommended_product,
              dosage_per_acre, application_timing, organic_alternative
       FROM fertilizer_guidelines
       WHERE report_id = $1
       ORDER BY id ASC`,
      [reportId]
    ),
    generateReportQr(report),
  ]);

  const parameters = interpretSoilParameters(report);

  return {
    status: 200,
    data: {
      report: {
        ...report,
        qrDataUrl: qr.qrDataUrl,
      },
      parameters,
      cropRecommendations: cropsRes.rows,
      fertilizerGuidelines: fertilizersRes.rows,
    },
  };
}

/**
 * GET /api/v1/reports/:id
 * Online preview JSON endpoint with full farmer/farm/sample/lab/QR/interpretation data.
 */
async function getReportPreview(req, res, next) {
  try {
    const reportId = Number(req.params.id);
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid report ID.' });
    }

    const result = await loadAuthorizedReport(reportId, req.user);
    if (result.status !== 200) {
      return res.status(result.status).json({ success: false, message: result.message });
    }

    return res.status(200).json({
      success: true,
      data: result.data,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/reports/:id/pdf
 * Streams a generated professional PDF Soil Health Report.
 */
async function downloadReportPdf(req, res, next) {
  try {
    const reportId = Number(req.params.id);
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid report ID.' });
    }

    const result = await loadAuthorizedReport(reportId, req.user);
    if (result.status !== 200) {
      return res.status(result.status).json({ success: false, message: result.message });
    }

    const pdfBuffer = await generateSoilReportPdfBuffer(result.data);
    const filename = `Soil-Report-${result.data.report.report_code}.pdf`;
    const disposition = req.query.disposition === 'inline' ? 'inline' : 'attachment';

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    return res.status(200).send(pdfBuffer);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  loadAuthorizedReport,
  getReportPreview,
  downloadReportPdf,
};
