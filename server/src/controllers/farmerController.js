const { pool } = require('../config/db');
const { loadAuthorizedReport } = require('./reportController');
const { interpretSoilParameters } = require('../services/reportService');

const SOIL_TYPES = ['Alluvial', 'Black', 'Red', 'Laterite', 'Sandy', 'Loamy', 'Clay', 'Other'];
const IRRIGATION_TYPES = ['Rainfed', 'Canal', 'Borewell', 'Drip', 'Sprinkler', 'Other'];

/**
 * Loads the complete farmer profile from users + farmers tables.
 */
async function fetchFarmerProfile(userId) {
  const result = await pool.query(
    `SELECT u.id AS user_id, u.full_name, u.email, u.phone, u.role, u.created_at,
            f.id AS farmer_id, f.village, f.district, f.state, f.pincode, f.preferred_language
     FROM users u
     JOIN farmers f ON f.user_id = u.id
     WHERE u.id = $1`,
    [userId]
  );
  return result.rows[0] || null;
}

/**
 * GET /api/v1/farmer/dashboard
 * Returns aggregated real PostgreSQL data for the Farmer Dashboard.
 */
async function getDashboard(req, res, next) {
  try {
    const farmerId = req.user.farmerId;
    const userId = req.user.id;

    const [
      profile,
      farmsRes,
      totalApptRes,
      upcomingApptsRes,
      reportsRes,
      samplesRes,
      notificationsRes,
      unreadCountRes,
    ] = await Promise.all([
      fetchFarmerProfile(userId),
      pool.query(
        `SELECT id, farmer_id, farm_name, area_acres, village, district, state,
                soil_type, irrigation_type, previous_crop, created_at
         FROM farms
         WHERE farmer_id = $1 AND is_archived = FALSE
         ORDER BY created_at DESC`,
        [farmerId]
      ),
      pool.query(
        `SELECT COUNT(*)::int AS total_appointments
         FROM appointments
         WHERE farmer_id = $1`,
        [farmerId]
      ),
      pool.query(
        `SELECT a.id, a.booking_code, a.test_package, a.appointment_date, a.time_slot,
                a.collection_type, a.pickup_address, a.status, a.total_fee, a.created_at,
                fm.id AS farm_id, fm.farm_name,
                l.id AS lab_id, l.lab_name, l.district AS lab_district, l.state AS lab_state
         FROM appointments a
         JOIN farms fm ON fm.id = a.farm_id
         JOIN laboratories l ON l.id = a.lab_id
         WHERE a.farmer_id = $1
           AND a.status NOT IN ('completed', 'cancelled', 'rejected')
         ORDER BY a.appointment_date ASC, a.created_at DESC`,
        [farmerId]
      ),
      pool.query(
        `SELECT r.id, r.report_code, r.health_score, r.overall_status, r.lab_remarks,
                r.report_pdf_url, r.published_at,
                fm.id AS farm_id, fm.farm_name, fm.area_acres, fm.soil_type,
                fm.irrigation_type, fm.district, fm.state, fm.previous_crop,
                l.lab_name,
                a.booking_code,
                ss.sample_code,
                sr.ph, sr.ec, sr.organic_carbon, sr.nitrogen, sr.phosphorus, sr.potassium, sr.tested_at
         FROM soil_reports r
         JOIN appointments a ON a.id = r.appointment_id
         JOIN farms fm ON fm.id = r.farm_id
         JOIN laboratories l ON l.id = r.lab_id
         JOIN soil_samples ss ON ss.appointment_id = a.id
         JOIN soil_results sr ON sr.id = r.result_id
         WHERE a.farmer_id = $1
           AND sr.result_status IN ('verified', 'published')
         ORDER BY r.published_at DESC`,
        [farmerId]
      ),
      pool.query(
        `SELECT a.id AS appointment_id, a.booking_code, a.status AS appointment_status,
                a.appointment_date, a.collection_type,
                fm.farm_name, l.lab_name,
                ss.id AS sample_id, ss.sample_code, ss.collector_name,
                ss.collected_at, ss.received_at, ss.sample_condition, ss.sample_status, ss.notes
         FROM appointments a
         JOIN farms fm ON fm.id = a.farm_id
         JOIN laboratories l ON l.id = a.lab_id
         LEFT JOIN soil_samples ss ON ss.appointment_id = a.id
         WHERE a.farmer_id = $1
           AND a.status NOT IN ('cancelled', 'rejected')
         ORDER BY a.created_at DESC
         LIMIT 10`,
        [farmerId]
      ),
      pool.query(
        `SELECT id, title, message, notification_type, reference_id, is_read, created_at
         FROM notifications
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 20`,
        [userId]
      ),
      pool.query(
        `SELECT COUNT(*)::int AS unread_count
         FROM notifications
         WHERE user_id = $1 AND is_read = FALSE`,
        [userId]
      ),
    ]);

    const farms = farmsRes.rows;
    const totalAreaAcres = Number(
      farms.reduce((sum, farm) => sum + Number(farm.area_acres || 0), 0).toFixed(2)
    );
    const activeSamplesCount = samplesRes.rows.filter((s) =>
      ['pending', 'confirmed', 'sample_collected', 'testing', 'report_ready'].includes(
        s.appointment_status
      )
    ).length;

    return res.status(200).json({
      success: true,
      data: {
        user: req.user,
        profile,
        stats: {
          farms: farms.length,
          totalAreaAcres,
          appointments: totalApptRes.rows[0].total_appointments,
          upcomingAppointments: upcomingApptsRes.rows.length,
          reports: reportsRes.rows.length,
          activeSamples: activeSamplesCount,
          unreadNotifications: unreadCountRes.rows[0].unread_count,
        },
        farms,
        upcomingAppointments: upcomingApptsRes.rows,
        recentReports: reportsRes.rows,
        sampleTracking: samplesRes.rows,
        notifications: notificationsRes.rows,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/farmer/profile
 */
async function getProfile(req, res, next) {
  try {
    const profile = await fetchFarmerProfile(req.user.id);
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Farmer profile not found.',
      });
    }
    return res.status(200).json({
      success: true,
      data: { profile },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/v1/farmer/profile
 */
async function updateProfile(req, res, next) {
  const client = await pool.connect();
  try {
    const {
      fullName,
      phone,
      village = null,
      district,
      state,
      pincode = null,
      preferredLanguage = 'en',
    } = req.body;

    await client.query('BEGIN');

    await client.query(
      `UPDATE users
       SET full_name = $1,
           phone = $2,
           updated_at = NOW()
       WHERE id = $3`,
      [fullName.trim(), phone.trim(), req.user.id]
    );

    await client.query(
      `UPDATE farmers
       SET village = $1,
           district = $2,
           state = $3,
           pincode = $4,
           preferred_language = $5
       WHERE user_id = $6`,
      [
        village ? village.trim() : null,
        district.trim(),
        state.trim(),
        pincode ? pincode.trim() : null,
        preferredLanguage.trim(),
        req.user.id,
      ]
    );

    await client.query('COMMIT');

    const profile = await fetchFarmerProfile(req.user.id);
    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: { profile },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Phone number is already registered to another account.',
      });
    }
    return next(err);
  } finally {
    client.release();
  }
}

/**
 * GET /api/v1/farmer/farms
 */
async function listFarms(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT id, farmer_id, farm_name, area_acres, village, district, state,
              soil_type, irrigation_type, previous_crop, created_at
       FROM farms
       WHERE farmer_id = $1 AND is_archived = FALSE
       ORDER BY created_at DESC`,
      [req.user.farmerId]
    );
    return res.status(200).json({
      success: true,
      data: { farms: result.rows },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/v1/farmer/farms
 */
async function createFarm(req, res, next) {
  try {
    const {
      farmName,
      areaAcres,
      village = null,
      district,
      state,
      soilType = 'Loamy',
      irrigationType = 'Rainfed',
      previousCrop = null,
    } = req.body;

    const result = await pool.query(
      `INSERT INTO farms (
         farmer_id, farm_name, area_acres, village, district, state,
         soil_type, irrigation_type, previous_crop
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, farmer_id, farm_name, area_acres, village, district, state,
                 soil_type, irrigation_type, previous_crop, created_at`,
      [
        req.user.farmerId,
        farmName.trim(),
        Number(areaAcres),
        village ? village.trim() : null,
        district.trim(),
        state.trim(),
        soilType,
        irrigationType,
        previousCrop ? previousCrop.trim() : null,
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Farm added successfully.',
      data: { farm: result.rows[0] },
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'You already have a farm with this name.',
      });
    }
    return next(err);
  }
}

/**
 * PUT /api/v1/farmer/farms/:id
 */
async function updateFarm(req, res, next) {
  try {
    const farmId = Number(req.params.id);
    if (!Number.isInteger(farmId) || farmId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid farm ID.' });
    }

    const {
      farmName,
      areaAcres,
      village = null,
      district,
      state,
      soilType = 'Loamy',
      irrigationType = 'Rainfed',
      previousCrop = null,
    } = req.body;

    const result = await pool.query(
      `UPDATE farms
       SET farm_name = $1,
           area_acres = $2,
           village = $3,
           district = $4,
           state = $5,
           soil_type = $6,
           irrigation_type = $7,
           previous_crop = $8
       WHERE id = $9 AND farmer_id = $10 AND is_archived = FALSE
       RETURNING id, farmer_id, farm_name, area_acres, village, district, state,
                 soil_type, irrigation_type, previous_crop, created_at`,
      [
        farmName.trim(),
        Number(areaAcres),
        village ? village.trim() : null,
        district.trim(),
        state.trim(),
        soilType,
        irrigationType,
        previousCrop ? previousCrop.trim() : null,
        farmId,
        req.user.farmerId,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Farm not found or you do not have permission to edit it.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Farm updated successfully.',
      data: { farm: result.rows[0] },
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'You already have another farm with this name.',
      });
    }
    return next(err);
  }
}

/**
 * DELETE /api/v1/farmer/farms/:id
 * Hard-deletes if no appointments reference the farm; otherwise archives it.
 */
async function deleteFarm(req, res, next) {
  try {
    const farmId = Number(req.params.id);
    if (!Number.isInteger(farmId) || farmId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid farm ID.' });
    }

    const existing = await pool.query(
      `SELECT id FROM farms WHERE id = $1 AND farmer_id = $2 AND is_archived = FALSE`,
      [farmId, req.user.farmerId]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Farm not found or you do not have permission to delete it.',
      });
    }

    const apptCheck = await pool.query(
      `SELECT 1 FROM appointments WHERE farm_id = $1 LIMIT 1`,
      [farmId]
    );

    if (apptCheck.rows.length > 0) {
      await pool.query(
        `UPDATE farms SET is_archived = TRUE WHERE id = $1 AND farmer_id = $2`,
        [farmId, req.user.farmerId]
      );
      return res.status(200).json({
        success: true,
        message: 'Farm archived because it has linked appointments or soil reports.',
        data: { archived: true, farmId },
      });
    }

    await pool.query(`DELETE FROM farms WHERE id = $1 AND farmer_id = $2`, [
      farmId,
      req.user.farmerId,
    ]);
    return res.status(200).json({
      success: true,
      message: 'Farm deleted successfully.',
      data: { archived: false, farmId },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/farmer/reports/:id
 * Returns full details of a soil report owned by the authenticated farmer.
 */
async function getReportDetail(req, res, next) {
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
 * GET /api/v1/farmer/notifications
 */
async function listNotifications(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT id, title, message, notification_type, reference_id, is_read, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.user.id]
    );
    return res.status(200).json({
      success: true,
      data: { notifications: result.rows },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/farmer/notification-logs
 * Returns Website, Email, and SMS delivery status logs for the authenticated user.
 */
async function listNotificationLogs(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT id, event_type, channel, recipient, status, error_message, created_at
       FROM notification_logs
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.user.id]
    );
    return res.status(200).json({
      success: true,
      data: { logs: result.rows },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/v1/farmer/notifications/:id/read
 */
async function markNotificationRead(req, res, next) {
  try {
    const notificationId = Number(req.params.id);
    if (!Number.isInteger(notificationId) || notificationId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid notification ID.' });
    }

    const result = await pool.query(
      `UPDATE notifications
       SET is_read = TRUE
       WHERE id = $1 AND user_id = $2
       RETURNING id, is_read`,
      [notificationId, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found.',
      });
    }

    return res.status(200).json({
      success: true,
      data: { notification: result.rows[0] },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/v1/farmer/notifications/read-all
 */
async function markAllNotificationsRead(req, res, next) {
  try {
    await pool.query(
      `UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE`,
      [req.user.id]
    );
    return res.status(200).json({
      success: true,
      message: 'All notifications marked as read.',
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/farmer/analytics
 * Returns farm-wise report history, Chart.js time-series, validated parameter classifications,
 * and previous-vs-current report comparison from real PostgreSQL records.
 */
async function getAnalytics(req, res, next) {
  try {
    const farmerId = req.user.farmerId;
    const farmId = req.query.farmId ? Number(req.query.farmId) : null;
    const reportId = req.query.reportId ? Number(req.query.reportId) : null;
    const compareReportId = req.query.compareReportId ? Number(req.query.compareReportId) : null;

    const farmsRes = await pool.query(
      `SELECT id, farm_name, area_acres, soil_type, district, state
       FROM farms
       WHERE farmer_id = $1 AND is_archived = FALSE
       ORDER BY created_at DESC`,
      [farmerId]
    );
    const farms = farmsRes.rows;

    if (farmId !== null) {
      if (!Number.isInteger(farmId) || farmId <= 0) {
        return res.status(400).json({ success: false, message: 'Invalid farm ID.' });
      }
      if (!farms.some((f) => f.id === farmId)) {
        return res.status(404).json({ success: false, message: 'Farm not found.' });
      }
    }

    const params = [farmerId];
    let farmFilterSql = '';
    if (farmId !== null) {
      params.push(farmId);
      farmFilterSql = `AND r.farm_id = $${params.length}`;
    }

    const reportsRes = await pool.query(
      `SELECT r.id, r.report_code, r.farm_id, r.health_score, r.overall_status,
              r.lab_remarks, r.published_at,
              fm.farm_name, fm.soil_type, fm.area_acres,
              l.lab_name, a.booking_code, ss.sample_code,
              sr.tested_by, sr.verified_by, sr.result_status, sr.tested_at,
              sr.ph, sr.ec, sr.organic_carbon, sr.nitrogen, sr.phosphorus, sr.potassium,
              sr.sulphur, sr.zinc, sr.iron, sr.boron, sr.additional_parameters
       FROM soil_reports r
       JOIN appointments a ON a.id = r.appointment_id
       JOIN farms fm ON fm.id = r.farm_id
       JOIN laboratories l ON l.id = r.lab_id
       JOIN soil_samples ss ON ss.appointment_id = a.id
       JOIN soil_results sr ON sr.id = r.result_id
       WHERE a.farmer_id = $1
         AND sr.result_status IN ('verified', 'published')
         ${farmFilterSql}
       ORDER BY r.published_at DESC, r.id DESC`,
      params
    );

    const reports = reportsRes.rows;
    if (reports.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          farms,
          reports: [],
          selectedReport: null,
          previousReport: null,
          comparison: [],
          timeSeries: [],
        },
      });
    }

    const selected =
      (reportId ? reports.find((r) => r.id === reportId) : null) || reports[0];

    const selectedIdx = reports.findIndex((r) => r.id === selected.id);
    const previous =
      (compareReportId
        ? reports.find((r) => r.id === compareReportId && r.id !== selected.id)
        : null) ||
      reports[selectedIdx + 1] ||
      null;

    const selectedParams = interpretSoilParameters(selected);
    const previousParams = previous ? interpretSoilParameters(previous) : [];
    const prevMap = new Map(previousParams.map((p) => [p.key, p]));

    const comparison = selectedParams.map((curr) => {
      const prev = prevMap.get(curr.key) || null;
      const delta = prev !== null ? Number((curr.value - prev.value).toFixed(2)) : null;
      return {
        key: curr.key,
        parameter: curr.parameter,
        unit: curr.unit,
        referenceRange: curr.referenceRange,
        currentValue: curr.value,
        currentStatus: curr.status,
        currentInterpretation: curr.interpretation,
        previousValue: prev ? prev.value : null,
        previousStatus: prev ? prev.status : null,
        delta,
      };
    });

    const timeSeries = [...reports].reverse().map((r) => ({
      reportId: r.id,
      reportCode: r.report_code,
      farmId: r.farm_id,
      farmName: r.farm_name,
      publishedAt: r.published_at,
      testedAt: r.tested_at,
      healthScore: r.health_score,
      overallStatus: r.overall_status,
      ph: Number(r.ph),
      ec: Number(r.ec),
      organicCarbon: Number(r.organic_carbon),
      nitrogen: Number(r.nitrogen),
      phosphorus: Number(r.phosphorus),
      potassium: Number(r.potassium),
    }));

    return res.status(200).json({
      success: true,
      data: {
        farms,
        reports,
        selectedReport: {
          ...selected,
          parameters: selectedParams,
        },
        previousReport: previous
          ? {
              ...previous,
              parameters: previousParams,
            }
          : null,
        comparison,
        timeSeries,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  SOIL_TYPES,
  IRRIGATION_TYPES,
  getDashboard,
  getAnalytics,
  getProfile,
  updateProfile,
  listFarms,
  createFarm,
  updateFarm,
  deleteFarm,
  getReportDetail,
  listNotifications,
  listNotificationLogs,
  markNotificationRead,
  markAllNotificationsRead,
};
