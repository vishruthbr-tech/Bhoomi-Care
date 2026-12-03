const crypto = require('crypto');
const QRCode = require('qrcode');
const { pool } = require('../config/db');
const { dispatchNotification } = require('../services/notificationService');

const SAMPLE_WORKFLOW_STATUSES = [
  'appointment_confirmed',
  'sample_collected',
  'sample_received',
  'testing_in_progress',
  'testing_completed',
  'report_published',
];

const STATUS_TO_APPOINTMENT = {
  appointment_confirmed: 'confirmed',
  sample_collected: 'sample_collected',
  sample_received: 'sample_collected',
  testing_in_progress: 'testing',
  testing_completed: 'report_ready',
  report_published: 'completed',
};

const STATUS_LABELS = {
  appointment_confirmed: 'Appointment confirmed',
  sample_collected: 'Sample collected',
  sample_received: 'Sample received by laboratory',
  testing_in_progress: 'Testing in progress',
  testing_completed: 'Testing completed',
  report_published: 'Report published',
};

function generateSampleCode() {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SMP-${year}-${suffix}`;
}

function extractSampleCode(rawInput) {
  const trimmed = decodeURIComponent(String(rawInput || '')).trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && parsed.sampleCode) {
        return String(parsed.sampleCode).trim();
      }
    } catch (_err) {
      // Fall through to raw string
    }
  }
  return trimmed;
}

async function buildQrDataUrl(sampleCode, bookingCode) {
  const payload = JSON.stringify({
    type: 'SMART_SOIL_SAMPLE',
    sampleCode,
    bookingCode,
  });
  const qrDataUrl = await QRCode.toDataURL(payload, { width: 260, margin: 2 });
  return { payload, qrDataUrl };
}

async function fetchSampleWithHistory(sampleCode) {
  const sampleRes = await pool.query(
    `SELECT ss.id, ss.appointment_id, ss.sample_code, ss.collector_name,
            ss.collected_at, ss.received_at, ss.sample_condition, ss.sample_status,
            ss.qr_payload, ss.notes, ss.created_at,
            a.booking_code, a.test_package, a.collection_type, a.status AS appointment_status,
            to_char(a.appointment_date, 'YYYY-MM-DD') AS appointment_date,
            a.time_slot, a.lab_id, a.farmer_id,
            fm.farm_name, fm.area_acres, fm.soil_type, fm.district AS farm_district, fm.state AS farm_state,
            u.full_name AS farmer_name, u.phone AS farmer_phone,
            l.lab_name, l.district AS lab_district, l.state AS lab_state
     FROM soil_samples ss
     JOIN appointments a ON a.id = ss.appointment_id
     JOIN farms fm ON fm.id = a.farm_id
     JOIN farmers f ON f.id = a.farmer_id
     JOIN users u ON u.id = f.user_id
     JOIN laboratories l ON l.id = a.lab_id
     WHERE ss.sample_code = $1`,
    [sampleCode]
  );

  if (sampleRes.rows.length === 0) return null;
  const sample = sampleRes.rows[0];

  const historyRes = await pool.query(
    `SELECT h.id, h.status, h.notes, h.created_at,
            u.full_name AS updated_by_name, u.role AS updated_by_role
     FROM sample_status_history h
     LEFT JOIN users u ON u.id = h.updated_by
     WHERE h.sample_id = $1
     ORDER BY h.created_at ASC, h.id ASC`,
    [sample.id]
  );

  const { qrDataUrl } = await buildQrDataUrl(sample.sample_code, sample.booking_code);
  return {
    ...sample,
    qrDataUrl,
    history: historyRes.rows,
  };
}

/**
 * POST /api/v1/samples/register (Approved Lab only)
 * Registers a sample for an accepted appointment, generates a unique sample ID & QR code,
 * and initializes the timestamped sample status history.
 */
async function registerSample(req, res, next) {
  const client = await pool.connect();
  try {
    const { appointmentId, collectorName = null, notes = null } = req.body;

    await client.query('BEGIN');

    const apptRes = await client.query(
      `SELECT a.id, a.booking_code, a.status, a.lab_id, f.user_id AS farmer_user_id
       FROM appointments a
       JOIN farmers f ON f.id = a.farmer_id
       WHERE a.id = $1 AND a.lab_id = $2`,
      [Number(appointmentId), req.user.labId]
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
        message: `Appointment must be accepted/confirmed before registering a sample (current status: ${appt.status}).`,
      });
    }

    const existing = await client.query(
      `SELECT id, sample_code FROM soil_samples WHERE appointment_id = $1`,
      [appt.id]
    );

    if (existing.rows.length > 0) {
      await client.query('COMMIT');
      const fullSample = await fetchSampleWithHistory(existing.rows[0].sample_code);
      return res.status(200).json({
        success: true,
        message: 'Sample already registered for this appointment.',
        data: { sample: fullSample },
      });
    }

    const sampleCode = generateSampleCode();
    const { payload } = await buildQrDataUrl(sampleCode, appt.booking_code);

    const sampleInsert = await client.query(
      `INSERT INTO soil_samples (
         appointment_id, sample_code, collector_name, sample_condition,
         sample_status, qr_payload, notes
       )
       VALUES ($1, $2, $3, 'pending', 'appointment_confirmed', $4, $5)
       RETURNING id, sample_code`,
      [
        appt.id,
        sampleCode,
        collectorName ? collectorName.trim() : null,
        payload,
        notes ? notes.trim() : 'Sample ID & QR label generated after appointment confirmation.',
      ]
    );

    await client.query(
      `INSERT INTO sample_status_history (sample_id, status, updated_by, notes)
       VALUES ($1, 'appointment_confirmed', $2, $3)`,
      [
        sampleInsert.rows[0].id,
        req.user.id,
        'Appointment confirmed and unique sample QR label generated.',
      ]
    );

    await client.query(
      `INSERT INTO notifications (user_id, title, message, notification_type, reference_id)
       VALUES ($1, 'Sample ID Generated', $2, 'sample', $3)`,
      [
        appt.farmer_user_id,
        `Unique Sample ID ${sampleCode} has been generated for your booking ${appt.booking_code}.`,
        appt.id,
      ]
    );

    await client.query('COMMIT');
    const fullSample = await fetchSampleWithHistory(sampleCode);
    return res.status(201).json({
      success: true,
      message: `Sample ${sampleCode} registered with QR code.`,
      data: { sample: fullSample },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
}

/**
 * GET /api/v1/samples/scan/:code (Approved Lab only)
 * Retrieves sample details and history by scanning its QR payload or sample code.
 */
async function scanSample(req, res, next) {
  try {
    const sampleCode = extractSampleCode(req.params.code);
    const sample = await fetchSampleWithHistory(sampleCode);

    if (!sample || sample.lab_id !== req.user.labId) {
      return res.status(404).json({
        success: false,
        message: 'Sample not found or not assigned to your laboratory.',
      });
    }

    return res.status(200).json({
      success: true,
      data: { sample },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/v1/samples/:code/status (Approved Lab only)
 * Updates the 6-stage sample status workflow and appends a timestamped history entry.
 */
async function updateSampleStatus(req, res, next) {
  const client = await pool.connect();
  try {
    const sampleCode = extractSampleCode(req.params.code);
    const { status, sampleCondition = null, collectorName = null, notes = null } = req.body;

    await client.query('BEGIN');

    const sampleRes = await client.query(
      `SELECT ss.id, ss.sample_code, ss.appointment_id, ss.sample_status,
              a.booking_code, a.lab_id, f.user_id AS farmer_user_id
       FROM soil_samples ss
       JOIN appointments a ON a.id = ss.appointment_id
       JOIN farmers f ON f.id = a.farmer_id
       WHERE ss.sample_code = $1`,
      [sampleCode]
    );

    if (sampleRes.rows.length === 0 || sampleRes.rows[0].lab_id !== req.user.labId) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Sample not found or not assigned to your laboratory.',
      });
    }

    const sample = sampleRes.rows[0];
    const appointmentStatus = STATUS_TO_APPOINTMENT[status];

    await client.query(
      `UPDATE soil_samples
       SET sample_status = $1::varchar,
           sample_condition = COALESCE($2, sample_condition),
           collector_name = COALESCE($3, collector_name),
           notes = COALESCE($4, notes),
           collected_at = CASE WHEN $1::varchar = 'sample_collected' THEN COALESCE(collected_at, NOW()) ELSE collected_at END,
           received_at = CASE WHEN $1::varchar = 'sample_received' THEN COALESCE(received_at, NOW()) ELSE received_at END
       WHERE id = $5`,
      [
        status,
        sampleCondition || null,
        collectorName ? collectorName.trim() : null,
        notes ? notes.trim() : null,
        sample.id,
      ]
    );

    await client.query(
      `UPDATE appointments
       SET status = $1, updated_at = NOW()
       WHERE id = $2`,
      [appointmentStatus, sample.appointment_id]
    );

    await client.query(
      `INSERT INTO sample_status_history (sample_id, status, updated_by, notes)
       VALUES ($1, $2, $3, $4)`,
      [
        sample.id,
        status,
        req.user.id,
        notes ? notes.trim() : STATUS_LABELS[status],
      ]
    );

    const eventMap = {
      sample_received: 'sample_received',
      testing_in_progress: 'testing_started',
      testing_completed: 'testing_completed',
      report_published: 'report_published',
    };

    await dispatchNotification({
      dbClient: client,
      userId: sample.farmer_user_id,
      title: `Sample Update: ${STATUS_LABELS[status]}`,
      message: `Sample ${sample.sample_code} (${sample.booking_code}) status updated to: ${STATUS_LABELS[status]}.`,
      notificationType: status === 'report_published' ? 'report' : 'sample',
      eventType: eventMap[status] || status,
      referenceId: sample.appointment_id,
    });

    await client.query('COMMIT');
    const updatedSample = await fetchSampleWithHistory(sample.sample_code);
    return res.status(200).json({
      success: true,
      message: `Sample status updated to "${STATUS_LABELS[status]}".`,
      data: { sample: updatedSample },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
}

/**
 * GET /api/v1/samples/:code/track (Farmer only, own samples)
 */
async function trackFarmerSample(req, res, next) {
  try {
    const sampleCode = extractSampleCode(req.params.code);
    const sample = await fetchSampleWithHistory(sampleCode);

    if (!sample || sample.farmer_id !== req.user.farmerId) {
      return res.status(404).json({
        success: false,
        message: 'Sample not found.',
      });
    }

    return res.status(200).json({
      success: true,
      data: { sample },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  SAMPLE_WORKFLOW_STATUSES,
  STATUS_LABELS,
  registerSample,
  scanSample,
  updateSampleStatus,
  trackFarmerSample,
};
