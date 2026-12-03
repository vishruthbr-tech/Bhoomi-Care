const { pool } = require('../config/db');
const { dispatchNotification } = require('../services/notificationService');

const SAMPLE_CONDITIONS = ['pending', 'acceptable', 'contaminated', 'insufficient'];
const OVERALL_STATUSES = ['poor', 'moderate', 'good', 'optimal'];

/**
 * Loads the laboratory profile joined with the owning user record.
 */
async function fetchLabProfile(userId) {
  const result = await pool.query(
    `SELECT l.id, l.user_id, l.lab_name, l.license_number, l.accreditation_doc_url,
            l.address, l.district, l.state, l.latitude, l.longitude,
            l.contact_phone, l.daily_capacity, l.base_fee, l.services_offered,
            l.available_time_slots, l.available_weekdays, l.unavailable_dates,
            l.verification_status, l.rejection_reason, l.verified_at, l.created_at,
            u.full_name AS owner_name, u.email, u.phone AS account_phone
     FROM laboratories l
     JOIN users u ON u.id = l.user_id
     WHERE l.user_id = $1`,
    [userId]
  );
  return result.rows[0] || null;
}

/**
 * GET /api/v1/lab/dashboard
 * Accessible to all authenticated lab accounts (including pending/rejected)
 * so they can check verification status and manage profile/capacity.
 * Operational queues are only populated once approved.
 */
async function getDashboard(req, res, next) {
  try {
    const profile = await fetchLabProfile(req.user.id);
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Laboratory profile not found.',
      });
    }

    const labId = profile.id;
    const isApproved = profile.verification_status === 'approved';

    const apptCountsRes = await pool.query(
      `SELECT
         COUNT(*)::int AS total_appointments,
         COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_requests,
         COUNT(*) FILTER (WHERE status IN ('confirmed', 'sample_collected', 'testing', 'report_ready'))::int AS active_schedule,
         COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_tests,
         COUNT(*) FILTER (WHERE appointment_date = CURRENT_DATE AND status NOT IN ('cancelled', 'rejected'))::int AS today_scheduled
       FROM appointments
       WHERE lab_id = $1`,
      [labId]
    );

    const reportCountRes = await pool.query(
      `SELECT COUNT(*)::int AS published_reports FROM soil_reports WHERE lab_id = $1`,
      [labId]
    );

    const counts = apptCountsRes.rows[0];
    const stats = {
      appointments: counts.total_appointments,
      pendingRequests: counts.pending_requests,
      activeSchedule: counts.active_schedule,
      completedTests: counts.completed_tests,
      publishedReports: reportCountRes.rows[0].published_reports,
      todayScheduled: counts.today_scheduled,
      dailyCapacity: profile.daily_capacity,
    };

    if (!isApproved) {
      return res.status(200).json({
        success: true,
        data: {
          user: req.user,
          verificationStatus: profile.verification_status,
          profile,
          stats,
          appointments: [],
          reports: [],
        },
      });
    }

    const [appointmentsRes, reportsRes] = await Promise.all([
      pool.query(
        `SELECT a.id, a.booking_code, a.test_package, a.appointment_date, a.time_slot,
                a.collection_type, a.pickup_address, a.status, a.status_reason,
                a.total_fee, a.created_at,
                fm.farm_name, fm.area_acres, fm.soil_type, fm.district AS farm_district, fm.state AS farm_state,
                u.full_name AS farmer_name, u.phone AS farmer_phone,
                ss.id AS sample_id, ss.sample_code, ss.collector_name,
                ss.collected_at, ss.received_at, ss.sample_condition, ss.sample_status, ss.notes AS sample_notes,
                sr.id AS result_id, sr.tested_by, sr.verified_by, sr.verified_at, sr.result_status,
                sr.ph, sr.ec, sr.organic_carbon,
                sr.nitrogen, sr.phosphorus, sr.potassium, sr.sulphur, sr.zinc, sr.iron, sr.boron,
                sr.additional_parameters, sr.tested_at,
                rp.id AS report_id, rp.report_code, rp.health_score, rp.overall_status, rp.lab_remarks, rp.published_at
         FROM appointments a
         JOIN farms fm ON fm.id = a.farm_id
         JOIN farmers f ON f.id = a.farmer_id
         JOIN users u ON u.id = f.user_id
         LEFT JOIN soil_samples ss ON ss.appointment_id = a.id
         LEFT JOIN soil_results sr ON sr.sample_id = ss.id
         LEFT JOIN soil_reports rp ON rp.appointment_id = a.id
         WHERE a.lab_id = $1
         ORDER BY
           CASE WHEN a.status = 'pending' THEN 0 ELSE 1 END,
           a.appointment_date ASC,
           a.created_at DESC`,
        [labId]
      ),
      pool.query(
        `SELECT r.id, r.report_code, r.health_score, r.overall_status, r.lab_remarks,
                r.published_at, a.booking_code, a.test_package,
                fm.farm_name, u.full_name AS farmer_name
         FROM soil_reports r
         JOIN appointments a ON a.id = r.appointment_id
         JOIN farms fm ON fm.id = r.farm_id
         JOIN farmers f ON f.id = a.farmer_id
         JOIN users u ON u.id = f.user_id
         WHERE r.lab_id = $1
         ORDER BY r.published_at DESC`,
        [labId]
      ),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        user: req.user,
        verificationStatus: profile.verification_status,
        profile,
        stats,
        appointments: appointmentsRes.rows,
        reports: reportsRes.rows,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/lab/profile
 */
async function getProfile(req, res, next) {
  try {
    const profile = await fetchLabProfile(req.user.id);
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Laboratory profile not found.' });
    }
    return res.status(200).json({ success: true, data: { profile } });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/v1/lab/profile
 */
async function updateProfile(req, res, next) {
  try {
    const {
      labName,
      contactPhone,
      address,
      district,
      state,
      latitude = null,
      longitude = null,
      dailyCapacity,
      baseFee,
      servicesOffered,
    } = req.body;

    const servicesJson = Array.isArray(servicesOffered)
      ? JSON.stringify(servicesOffered.map((s) => String(s).trim()).filter(Boolean))
      : null;

    await pool.query(
      `UPDATE laboratories
       SET lab_name = $1,
           contact_phone = $2,
           address = $3,
           district = $4,
           state = $5,
           latitude = $6,
           longitude = $7,
           daily_capacity = $8,
           base_fee = $9,
           services_offered = COALESCE($10::jsonb, services_offered)
       WHERE user_id = $11`,
      [
        labName.trim(),
        contactPhone.trim(),
        address.trim(),
        district.trim(),
        state.trim(),
        latitude !== null && latitude !== '' ? Number(latitude) : null,
        longitude !== null && longitude !== '' ? Number(longitude) : null,
        Number(dailyCapacity),
        Number(baseFee),
        servicesJson,
        req.user.id,
      ]
    );

    const profile = await fetchLabProfile(req.user.id);
    return res.status(200).json({
      success: true,
      message: 'Laboratory profile updated successfully.',
      data: { profile },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/v1/lab/availability
 * Configures available weekdays, time slots, unavailable dates, and daily capacity.
 */
async function updateAvailability(req, res, next) {
  try {
    const {
      dailyCapacity,
      availableTimeSlots,
      availableWeekdays,
      unavailableDates = [],
    } = req.body;

    const cleanSlots = Array.from(
      new Set((availableTimeSlots || []).map((s) => String(s).trim()).filter(Boolean))
    );
    const cleanWeekdays = Array.from(
      new Set((availableWeekdays || []).map(Number).filter((d) => d >= 0 && d <= 6))
    );
    const cleanDates = Array.from(
      new Set(
        (unavailableDates || [])
          .map((d) => String(d).trim())
          .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
      )
    );

    await pool.query(
      `UPDATE laboratories
       SET daily_capacity = $1,
           available_time_slots = $2::jsonb,
           available_weekdays = $3::jsonb,
           unavailable_dates = $4::jsonb
       WHERE user_id = $5`,
      [
        Number(dailyCapacity),
        JSON.stringify(cleanSlots),
        JSON.stringify(cleanWeekdays),
        JSON.stringify(cleanDates),
        req.user.id,
      ]
    );

    const profile = await fetchLabProfile(req.user.id);
    return res.status(200).json({
      success: true,
      message: 'Testing availability and capacity updated.',
      data: { profile },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/lab/appointments (Approved labs only)
 */
async function listAppointments(req, res, next) {
  try {
    const appts = await pool.query(
      `SELECT a.id, a.booking_code, a.test_package, a.appointment_date, a.time_slot,
              a.collection_type, a.pickup_address, a.status, a.status_reason,
              a.total_fee, fm.farm_name, u.full_name AS farmer_name
       FROM appointments a
       JOIN farms fm ON fm.id = a.farm_id
       JOIN farmers f ON f.id = a.farmer_id
       JOIN users u ON u.id = f.user_id
       WHERE a.lab_id = $1
       ORDER BY a.appointment_date DESC`,
      [req.user.labId]
    );
    return res.status(200).json({ success: true, data: { appointments: appts.rows } });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/v1/lab/appointments/:id/decision (Approved labs only)
 */
async function decideAppointment(req, res, next) {
  const client = await pool.connect();
  try {
    const appointmentId = Number(req.params.id);
    if (!Number.isInteger(appointmentId) || appointmentId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid appointment ID.' });
    }

    const { decision, reason = null } = req.body;
    const newStatus = decision === 'accept' ? 'confirmed' : 'rejected';

    await client.query('BEGIN');

    const apptRes = await client.query(
      `SELECT a.id, a.booking_code, a.status, f.user_id AS farmer_user_id
       FROM appointments a
       JOIN farmers f ON f.id = a.farmer_id
       WHERE a.id = $1 AND a.lab_id = $2`,
      [appointmentId, req.user.labId]
    );

    if (apptRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Appointment not found or not assigned to your laboratory.',
      });
    }

    const appt = apptRes.rows[0];
    if (appt.status !== 'pending') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: `Only pending appointments can be accepted or rejected (current status: ${appt.status}).`,
      });
    }

    const updatedRes = await client.query(
      `UPDATE appointments
       SET status = $1,
           status_reason = $2,
           updated_at = NOW()
       WHERE id = $3 AND lab_id = $4
       RETURNING id, booking_code, status, status_reason`,
      [
        newStatus,
        newStatus === 'rejected' ? reason || 'Slot unavailable at selected laboratory.' : null,
        appointmentId,
        req.user.labId,
      ]
    );

    await dispatchNotification({
      dbClient: client,
      userId: appt.farmer_user_id,
      title: newStatus === 'confirmed' ? 'Appointment Confirmed' : 'Appointment Rejected',
      message:
        newStatus === 'confirmed'
          ? `Your soil test booking ${appt.booking_code} has been confirmed by ${req.user.labName}.`
          : `Your soil test booking ${appt.booking_code} was rejected: ${updatedRes.rows[0].status_reason}`,
      notificationType: 'appointment',
      eventType: newStatus === 'confirmed' ? 'appointment_confirmed' : 'appointment_cancelled',
      referenceId: appointmentId,
    });

    await client.query('COMMIT');
    return res.status(200).json({
      success: true,
      message: `Appointment ${newStatus}.`,
      data: { appointment: updatedRes.rows[0] },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
}

/**
 * PUT /api/v1/lab/appointments/:id/sample (Approved labs only)
 */
async function upsertSample(req, res, next) {
  const client = await pool.connect();
  try {
    const appointmentId = Number(req.params.id);
    if (!Number.isInteger(appointmentId) || appointmentId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid appointment ID.' });
    }

    const {
      sampleCode,
      collectorName = null,
      sampleCondition = 'acceptable',
      notes = null,
      nextStatus = 'sample_collected',
    } = req.body;

    await client.query('BEGIN');

    const apptRes = await client.query(
      `SELECT a.id, a.booking_code, a.status, f.user_id AS farmer_user_id
       FROM appointments a
       JOIN farmers f ON f.id = a.farmer_id
       WHERE a.id = $1 AND a.lab_id = $2`,
      [appointmentId, req.user.labId]
    );

    if (apptRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Appointment not found or not assigned to your laboratory.',
      });
    }

    const appt = apptRes.rows[0];
    if (!['confirmed', 'sample_collected', 'testing'].includes(appt.status)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: `Cannot manage sample when appointment status is ${appt.status}.`,
      });
    }

    const sampleRes = await client.query(
      `INSERT INTO soil_samples (
         appointment_id, sample_code, collector_name, collected_at, received_at, sample_condition, notes
       )
       VALUES ($1, $2, $3, NOW(), NOW(), $4, $5)
       ON CONFLICT (appointment_id)
       DO UPDATE SET
         sample_code = EXCLUDED.sample_code,
         collector_name = EXCLUDED.collector_name,
         sample_condition = EXCLUDED.sample_condition,
         notes = EXCLUDED.notes,
         received_at = COALESCE(soil_samples.received_at, NOW())
       RETURNING *`,
      [
        appointmentId,
        sampleCode.trim(),
        collectorName ? collectorName.trim() : null,
        sampleCondition,
        notes ? notes.trim() : null,
      ]
    );

    await client.query(
      `UPDATE appointments SET status = $1, updated_at = NOW() WHERE id = $2`,
      [nextStatus, appointmentId]
    );

    await client.query(
      `INSERT INTO notifications (user_id, title, message, notification_type, reference_id)
       VALUES ($1, $2, $3, 'sample', $4)`,
      [
        appt.farmer_user_id,
        'Soil Sample Status Updated',
        `Sample ${sampleCode.trim()} for booking ${appt.booking_code} is now marked as ${nextStatus.replace(/_/g, ' ')}.`,
        appointmentId,
      ]
    );

    await client.query('COMMIT');
    return res.status(200).json({
      success: true,
      message: 'Sample record saved.',
      data: { sample: sampleRes.rows[0], appointmentStatus: nextStatus },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Sample code already exists. Please use a unique sample code.',
      });
    }
    return next(err);
  } finally {
    client.release();
  }
}

function toNullableNumber(val) {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : NaN;
}

/**
 * GET /api/v1/lab/appointments/:id/results (Approved labs only)
 * Returns current soil results (draft/verified/published) and full result history.
 */
async function getTestResults(req, res, next) {
  try {
    const appointmentId = Number(req.params.id);
    if (!Number.isInteger(appointmentId) || appointmentId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid appointment ID.' });
    }

    const apptRes = await pool.query(
      `SELECT a.id, a.booking_code, a.status,
              ss.id AS sample_id, ss.sample_code,
              fm.farm_name, u.full_name AS farmer_name,
              sr.id AS result_id, sr.tested_by, sr.verified_by, sr.verified_at, sr.result_status,
              sr.ph, sr.ec, sr.organic_carbon, sr.nitrogen, sr.phosphorus, sr.potassium,
              sr.sulphur, sr.zinc, sr.iron, sr.boron, sr.additional_parameters, sr.tested_at
       FROM appointments a
       JOIN farms fm ON fm.id = a.farm_id
       JOIN farmers f ON f.id = a.farmer_id
       JOIN users u ON u.id = f.user_id
       LEFT JOIN soil_samples ss ON ss.appointment_id = a.id
       LEFT JOIN soil_results sr ON sr.sample_id = ss.id
       WHERE a.id = $1 AND a.lab_id = $2`,
      [appointmentId, req.user.labId]
    );

    if (apptRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found or not assigned to your laboratory.',
      });
    }

    const row = apptRes.rows[0];
    let history = [];
    if (row.result_id) {
      const histRes = await pool.query(
        `SELECT id, action, staff_name, snapshot, created_at
         FROM soil_result_history
         WHERE result_id = $1
         ORDER BY created_at DESC, id DESC`,
        [row.result_id]
      );
      history = histRes.rows;
    }

    return res.status(200).json({
      success: true,
      data: {
        result: row.result_id ? row : null,
        history,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/v1/lab/appointments/:id/results (Approved labs only)
 * Supports action = 'draft' (incomplete measurements allowed) or 'verify' (all 6 core parameters required).
 */
async function saveTestResults(req, res, next) {
  const client = await pool.connect();
  try {
    const appointmentId = Number(req.params.id);
    if (!Number.isInteger(appointmentId) || appointmentId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid appointment ID.' });
    }

    const {
      action = 'verify',
      testedBy = '',
      verifiedBy = '',
      ph,
      ec,
      organicCarbon,
      nitrogen,
      phosphorus,
      potassium,
      sulphur = null,
      zinc = null,
      iron = null,
      boron = null,
      additionalParameters = [],
    } = req.body;

    if (!['draft', 'verify'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Action must be draft or verify.' });
    }

    const parsed = {
      ph: toNullableNumber(ph),
      ec: toNullableNumber(ec),
      organicCarbon: toNullableNumber(organicCarbon),
      nitrogen: toNullableNumber(nitrogen),
      phosphorus: toNullableNumber(phosphorus),
      potassium: toNullableNumber(potassium),
      sulphur: toNullableNumber(sulphur),
      zinc: toNullableNumber(zinc),
      iron: toNullableNumber(iron),
      boron: toNullableNumber(boron),
    };

    // Range & numeric validation for any provided values
    if (Number.isNaN(parsed.ph) || (parsed.ph !== null && (parsed.ph < 0 || parsed.ph > 14))) {
      return res.status(400).json({ success: false, message: 'pH must be between 0 and 14.' });
    }
    if (Number.isNaN(parsed.ec) || (parsed.ec !== null && parsed.ec < 0)) {
      return res.status(400).json({ success: false, message: 'Electrical conductivity (EC) must be 0 or greater.' });
    }
    if (
      Number.isNaN(parsed.organicCarbon) ||
      (parsed.organicCarbon !== null && (parsed.organicCarbon < 0 || parsed.organicCarbon > 100))
    ) {
      return res.status(400).json({ success: false, message: 'Organic carbon must be between 0 and 100%.' });
    }
    for (const key of ['nitrogen', 'phosphorus', 'potassium', 'sulphur', 'zinc', 'iron', 'boron']) {
      if (Number.isNaN(parsed[key]) || (parsed[key] !== null && parsed[key] < 0)) {
        return res.status(400).json({ success: false, message: `${key} must be 0 or greater.` });
      }
    }

    const cleanAdditional = Array.isArray(additionalParameters)
      ? additionalParameters
          .filter((p) => p && String(p.name || '').trim())
          .map((p) => ({
            name: String(p.name).trim(),
            value: Number(p.value),
            unit: String(p.unit || '').trim(),
          }))
      : [];

    for (const item of cleanAdditional) {
      if (!Number.isFinite(item.value) || item.value < 0 || !item.unit) {
        return res.status(400).json({
          success: false,
          message: `Additional parameter "${item.name}" must have a valid non-negative number and unit.`,
        });
      }
    }

    if (action === 'verify') {
      const missingCore = ['ph', 'ec', 'organicCarbon', 'nitrogen', 'phosphorus', 'potassium'].filter(
        (k) => parsed[k] === null
      );
      if (!String(testedBy).trim() || missingCore.length > 0) {
        return res.status(400).json({
          success: false,
          message:
            'Analyst name and all 6 required parameters (pH, EC, Organic Carbon, Nitrogen, Phosphorus, Potassium) are required to verify results.',
        });
      }
    }

    await client.query('BEGIN');

    const apptRes = await client.query(
      `SELECT a.id, a.booking_code, a.status, sr.result_status
       FROM appointments a
       LEFT JOIN soil_samples ss ON ss.appointment_id = a.id
       LEFT JOIN soil_results sr ON sr.sample_id = ss.id
       WHERE a.id = $1 AND a.lab_id = $2`,
      [appointmentId, req.user.labId]
    );

    if (apptRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Appointment not found or not assigned to your laboratory.',
      });
    }

    const appt = apptRes.rows[0];
    if (['pending', 'cancelled', 'rejected'].includes(appt.status)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: `Appointment must be confirmed before entering test results (current: ${appt.status}).`,
      });
    }

    if (appt.result_status === 'published' && action === 'draft') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Cannot revert already published results back to draft.',
      });
    }

    // Ensure a soil_samples record exists for this appointment
    let sampleRes = await client.query(
      `SELECT id FROM soil_samples WHERE appointment_id = $1`,
      [appointmentId]
    );
    if (sampleRes.rows.length === 0) {
      sampleRes = await client.query(
        `INSERT INTO soil_samples (
           appointment_id, sample_code, collector_name, collected_at, received_at,
           sample_condition, sample_status
         )
         VALUES ($1, $2, $3, NOW(), NOW(), 'acceptable', 'testing_in_progress')
         RETURNING id`,
        [appointmentId, `SMP-${appt.booking_code}`, req.user.labName]
      );
    }

    const sampleId = sampleRes.rows[0].id;
    const nextResultStatus = action === 'verify' ? 'verified' : 'draft';
    const verifierName =
      action === 'verify' ? String(verifiedBy || testedBy).trim() : null;

    const resultRes = await client.query(
      `INSERT INTO soil_results (
         sample_id, tested_by, verified_by, verified_at, result_status,
         ph, ec, organic_carbon, nitrogen, phosphorus, potassium,
         sulphur, zinc, iron, boron, additional_parameters, tested_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16::jsonb, NOW())
       ON CONFLICT (sample_id)
       DO UPDATE SET
         tested_by = EXCLUDED.tested_by,
         verified_by = EXCLUDED.verified_by,
         verified_at = EXCLUDED.verified_at,
         result_status = EXCLUDED.result_status,
         ph = EXCLUDED.ph,
         ec = EXCLUDED.ec,
         organic_carbon = EXCLUDED.organic_carbon,
         nitrogen = EXCLUDED.nitrogen,
         phosphorus = EXCLUDED.phosphorus,
         potassium = EXCLUDED.potassium,
         sulphur = EXCLUDED.sulphur,
         zinc = EXCLUDED.zinc,
         iron = EXCLUDED.iron,
         boron = EXCLUDED.boron,
         additional_parameters = EXCLUDED.additional_parameters,
         tested_at = NOW()
       RETURNING *`,
      [
        sampleId,
        String(testedBy || '').trim() || null,
        verifierName,
        action === 'verify' ? new Date() : null,
        nextResultStatus,
        parsed.ph,
        parsed.ec,
        parsed.organicCarbon,
        parsed.nitrogen,
        parsed.phosphorus,
        parsed.potassium,
        parsed.sulphur,
        parsed.zinc,
        parsed.iron,
        parsed.boron,
        JSON.stringify(cleanAdditional),
      ]
    );

    const savedResult = resultRes.rows[0];
    const historyAction = action === 'verify' ? 'verified' : 'draft_saved';
    const staffName = verifierName || String(testedBy || req.user.fullName).trim();

    await client.query(
      `INSERT INTO soil_result_history (result_id, action, actor_id, staff_name, snapshot)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [
        savedResult.id,
        historyAction,
        req.user.id,
        staffName,
        JSON.stringify({
          result_status: savedResult.result_status,
          tested_by: savedResult.tested_by,
          verified_by: savedResult.verified_by,
          ph: savedResult.ph,
          ec: savedResult.ec,
          organic_carbon: savedResult.organic_carbon,
          nitrogen: savedResult.nitrogen,
          phosphorus: savedResult.phosphorus,
          potassium: savedResult.potassium,
          sulphur: savedResult.sulphur,
          zinc: savedResult.zinc,
          iron: savedResult.iron,
          boron: savedResult.boron,
          additional_parameters: savedResult.additional_parameters,
        }),
      ]
    );

    if (action === 'verify') {
      if (appt.status !== 'completed') {
        await client.query(
          `UPDATE appointments SET status = 'report_ready', updated_at = NOW() WHERE id = $1`,
          [appointmentId]
        );
      }
      await client.query(
        `UPDATE soil_samples SET sample_status = 'testing_completed' WHERE id = $1 AND sample_status <> 'report_published'`,
        [sampleId]
      );
      await client.query(
        `INSERT INTO sample_status_history (sample_id, status, updated_by, notes)
         VALUES ($1, 'testing_completed', $2, $3)`,
        [sampleId, req.user.id, `Results verified by ${staffName}.`]
      );
    } else if (['confirmed', 'sample_collected'].includes(appt.status)) {
      await client.query(
        `UPDATE appointments SET status = 'testing', updated_at = NOW() WHERE id = $1`,
        [appointmentId]
      );
    }

    await client.query('COMMIT');
    return res.status(200).json({
      success: true,
      message:
        action === 'verify'
          ? 'Soil test results verified and ready for report publication.'
          : 'Incomplete soil test results saved as draft.',
      data: { result: savedResult },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
}

/**
 * POST /api/v1/lab/appointments/:id/publish-report (Approved labs only)
 */
async function publishReport(req, res, next) {
  const client = await pool.connect();
  try {
    const appointmentId = Number(req.params.id);
    if (!Number.isInteger(appointmentId) || appointmentId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid appointment ID.' });
    }

    const { healthScore, overallStatus, labRemarks = null } = req.body;

    await client.query('BEGIN');

    const apptRes = await client.query(
      `SELECT a.id, a.booking_code, a.farm_id, a.lab_id,
              fm.farm_name, f.user_id AS farmer_user_id,
              sr.id AS result_id, sr.result_status, sr.tested_by, sr.verified_by
       FROM appointments a
       JOIN farms fm ON fm.id = a.farm_id
       JOIN farmers f ON f.id = a.farmer_id
       LEFT JOIN soil_samples ss ON ss.appointment_id = a.id
       LEFT JOIN soil_results sr ON sr.sample_id = ss.id
       WHERE a.id = $1 AND a.lab_id = $2`,
      [appointmentId, req.user.labId]
    );

    if (apptRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Appointment not found or not assigned to your laboratory.',
      });
    }

    const appt = apptRes.rows[0];
    if (!appt.result_id) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Please record soil test results before publishing a report.',
      });
    }

    if (!['verified', 'published'].includes(appt.result_status)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Results must be reviewed and verified before publishing the finalized report.',
      });
    }

    const reportCode = `RPT-${new Date().getFullYear()}-${String(appointmentId).padStart(4, '0')}`;

    const reportRes = await client.query(
      `INSERT INTO soil_reports (
         report_code, appointment_id, result_id, farm_id, lab_id,
         health_score, overall_status, lab_remarks, published_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
       ON CONFLICT (appointment_id)
       DO UPDATE SET
         health_score = EXCLUDED.health_score,
         overall_status = EXCLUDED.overall_status,
         lab_remarks = EXCLUDED.lab_remarks,
         published_at = NOW()
       RETURNING *`,
      [
        reportCode,
        appointmentId,
        appt.result_id,
        appt.farm_id,
        req.user.labId,
        Number(healthScore),
        overallStatus,
        labRemarks ? labRemarks.trim() : null,
      ]
    );

    await client.query(
      `UPDATE soil_reports SET report_pdf_url = $1 WHERE id = $2`,
      [`/api/v1/reports/${reportRes.rows[0].id}/pdf`, reportRes.rows[0].id]
    );

    await client.query(
      `UPDATE soil_results SET result_status = 'published' WHERE id = $1`,
      [appt.result_id]
    );

    await client.query(
      `INSERT INTO soil_result_history (result_id, action, actor_id, staff_name, snapshot)
       VALUES ($1, 'published', $2, $3, $4::jsonb)`,
      [
        appt.result_id,
        req.user.id,
        appt.verified_by || appt.tested_by || req.user.fullName,
        JSON.stringify({
          report_code: reportRes.rows[0].report_code,
          health_score: reportRes.rows[0].health_score,
          overall_status: reportRes.rows[0].overall_status,
        }),
      ]
    );

    await client.query(
      `UPDATE appointments SET status = 'completed', updated_at = NOW() WHERE id = $1`,
      [appointmentId]
    );

    const sampleUpdate = await client.query(
      `UPDATE soil_samples SET sample_status = 'report_published' WHERE appointment_id = $1 RETURNING id`,
      [appointmentId]
    );
    if (sampleUpdate.rows.length > 0) {
      await client.query(
        `INSERT INTO sample_status_history (sample_id, status, updated_by, notes)
         VALUES ($1, 'report_published', $2, $3)`,
        [
          sampleUpdate.rows[0].id,
          req.user.id,
          `Soil Health Report ${reportRes.rows[0].report_code} published.`,
        ]
      );
    }

    await dispatchNotification({
      dbClient: client,
      userId: appt.farmer_user_id,
      title: 'Soil Health Report Ready',
      message: `Your soil report ${reportRes.rows[0].report_code} for ${appt.farm_name} has been published by ${req.user.labName}.`,
      notificationType: 'report',
      eventType: 'report_published',
      referenceId: reportRes.rows[0].id,
    });

    await client.query(
      `INSERT INTO audit_logs (actor_id, actor_role, action, target_type, target_id, details)
       VALUES ($1, 'lab', 'REPORT_PUBLISHED', 'soil_reports', $2, $3)`,
      [
        req.user.id,
        reportRes.rows[0].id,
        JSON.stringify({ reportCode: reportRes.rows[0].report_code, appointmentId }),
      ]
    );

    await client.query('COMMIT');
    return res.status(201).json({
      success: true,
      message: 'Soil Health Report published successfully.',
      data: { report: reportRes.rows[0] },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
}

module.exports = {
  SAMPLE_CONDITIONS,
  OVERALL_STATUSES,
  getDashboard,
  getProfile,
  updateProfile,
  updateAvailability,
  listAppointments,
  decideAppointment,
  upsertSample,
  getTestResults,
  saveTestResults,
  publishReport,
};
