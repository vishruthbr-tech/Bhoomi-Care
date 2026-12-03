const crypto = require('crypto');
const { pool } = require('../config/db');
const { dispatchNotification } = require('../services/notificationService');

/**
 * Formats a Date or YYYY-MM-DD string to YYYY-MM-DD in UTC.
 */
function toIsoDateString(input) {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    return input;
  }
  const d = new Date(input);
  return d.toISOString().slice(0, 10);
}

function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function getWeekdayFromIsoDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function validateLabDateAndSlot(lab, appointmentDate, timeSlot) {
  const today = getTodayIsoDate();
  if (appointmentDate < today) {
    return { valid: false, message: 'Appointment date cannot be in the past.' };
  }

  const unavailableDates = Array.isArray(lab.unavailable_dates) ? lab.unavailable_dates : [];
  if (unavailableDates.includes(appointmentDate)) {
    return { valid: false, message: 'The laboratory is unavailable on the selected date.' };
  }

  const availableWeekdays = Array.isArray(lab.available_weekdays)
    ? lab.available_weekdays.map(Number)
    : [1, 2, 3, 4, 5, 6];
  const weekday = getWeekdayFromIsoDate(appointmentDate);
  if (!availableWeekdays.includes(weekday)) {
    return { valid: false, message: 'The laboratory does not operate on this day of the week.' };
  }

  if (timeSlot) {
    const slots = Array.isArray(lab.available_time_slots) ? lab.available_time_slots : [];
    if (!slots.includes(timeSlot)) {
      return { valid: false, message: 'Selected time slot is not offered by this laboratory.' };
    }
  }

  return { valid: true };
}

function generateBookingCode() {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SS-${year}-${suffix}`;
}

/**
 * GET /api/v1/appointments/labs
 * Publicly searchable directory of approved soil testing laboratories.
 */
async function searchLabs(req, res, next) {
  try {
    const { search = '', district = '', state = '', service = '' } = req.query;
    const conditions = [`l.verification_status = 'approved'`];
    const params = [];

    if (search.trim()) {
      params.push(`%${search.trim()}%`);
      conditions.push(
        `(l.lab_name ILIKE $${params.length} OR l.district ILIKE $${params.length} OR l.state ILIKE $${params.length} OR l.address ILIKE $${params.length})`
      );
    }
    if (district.trim()) {
      params.push(`%${district.trim()}%`);
      conditions.push(`l.district ILIKE $${params.length}`);
    }
    if (state.trim()) {
      params.push(`%${state.trim()}%`);
      conditions.push(`l.state ILIKE $${params.length}`);
    }
    if (service.trim()) {
      params.push(JSON.stringify([service.trim()]));
      conditions.push(`l.services_offered @> $${params.length}::jsonb`);
    }

    const result = await pool.query(
      `SELECT l.id, l.lab_name, l.license_number, l.address, l.district, l.state,
              l.latitude, l.longitude, l.contact_phone, l.daily_capacity, l.base_fee,
              l.services_offered, l.available_time_slots, l.available_weekdays, l.unavailable_dates
       FROM laboratories l
       WHERE ${conditions.join(' AND ')}
       ORDER BY l.lab_name ASC`,
      params
    );

    return res.status(200).json({
      success: true,
      data: { laboratories: result.rows },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/appointments/labs/:labId/availability
 * Returns date & time-slot availability for an approved laboratory.
 */
async function getLabAvailability(req, res, next) {
  try {
    const labId = Number(req.params.labId);
    if (!Number.isInteger(labId) || labId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid laboratory ID.' });
    }

    const labRes = await pool.query(
      `SELECT id, lab_name, verification_status, daily_capacity, base_fee,
              services_offered, available_time_slots, available_weekdays, unavailable_dates
       FROM laboratories
       WHERE id = $1`,
      [labId]
    );

    if (labRes.rows.length === 0 || labRes.rows[0].verification_status !== 'approved') {
      return res.status(404).json({
        success: false,
        message: 'Approved laboratory not found.',
      });
    }

    const lab = labRes.rows[0];
    const requestedDate = req.query.date ? toIsoDateString(req.query.date) : null;

    if (requestedDate) {
      const check = validateLabDateAndSlot(lab, requestedDate, null);
      const slotCountsRes = await pool.query(
        `SELECT time_slot, COUNT(*)::int AS booked_count
         FROM appointments
         WHERE lab_id = $1
           AND appointment_date = $2
           AND status NOT IN ('cancelled', 'rejected')
         GROUP BY time_slot`,
        [labId, requestedDate]
      );

      const slotMap = new Map(slotCountsRes.rows.map((r) => [r.time_slot, r.booked_count]));
      const totalBooked = slotCountsRes.rows.reduce((sum, r) => sum + r.booked_count, 0);
      const remainingCapacity = Math.max(0, lab.daily_capacity - totalBooked);
      const slots = (lab.available_time_slots || []).map((timeSlot) => ({
        timeSlot,
        bookedCount: slotMap.get(timeSlot) || 0,
      }));

      return res.status(200).json({
        success: true,
        data: {
          labId: lab.id,
          labName: lab.lab_name,
          date: requestedDate,
          isAvailable: check.valid && remainingCapacity > 0,
          reason: !check.valid
            ? check.message
            : remainingCapacity === 0
              ? 'Daily capacity reached for this date.'
              : null,
          dailyCapacity: lab.daily_capacity,
          totalBooked,
          remainingCapacity,
          slots,
        },
      });
    }

    // Return next 14 days overview
    const today = getTodayIsoDate();
    const countsRes = await pool.query(
      `SELECT to_char(appointment_date, 'YYYY-MM-DD') AS date_str, COUNT(*)::int AS booked_count
       FROM appointments
       WHERE lab_id = $1
         AND appointment_date >= $2::date
         AND appointment_date < ($2::date + INTERVAL '14 days')
         AND status NOT IN ('cancelled', 'rejected')
       GROUP BY appointment_date`,
      [labId, today]
    );

    const countMap = new Map(countsRes.rows.map((r) => [r.date_str, r.booked_count]));
    const days = [];
    const baseDate = new Date(`${today}T00:00:00Z`);

    for (let i = 0; i < 14; i += 1) {
      const d = new Date(baseDate.getTime() + i * 86400000);
      const iso = d.toISOString().slice(0, 10);
      const check = validateLabDateAndSlot(lab, iso, null);
      const bookedCount = countMap.get(iso) || 0;
      const remainingCapacity = Math.max(0, lab.daily_capacity - bookedCount);
      days.push({
        date: iso,
        weekday: d.getUTCDay(),
        isAvailable: check.valid && remainingCapacity > 0,
        bookedCount,
        remainingCapacity,
        dailyCapacity: lab.daily_capacity,
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        labId: lab.id,
        labName: lab.lab_name,
        dailyCapacity: lab.daily_capacity,
        availableTimeSlots: lab.available_time_slots,
        days,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/appointments/my
 * Returns full booking history for the authenticated farmer.
 */
async function getMyAppointments(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT a.id, a.booking_code, a.test_package,
              to_char(a.appointment_date, 'YYYY-MM-DD') AS appointment_date,
              a.time_slot,
              a.collection_type, a.pickup_address, a.status, a.status_reason,
              a.total_fee, a.created_at, a.updated_at,
              fm.id AS farm_id, fm.farm_name, fm.area_acres, fm.soil_type,
              l.id AS lab_id, l.lab_name, l.district AS lab_district, l.state AS lab_state,
              l.contact_phone AS lab_phone,
              rp.id AS report_id, rp.report_code
       FROM appointments a
       JOIN farms fm ON fm.id = a.farm_id
       JOIN laboratories l ON l.id = a.lab_id
       LEFT JOIN soil_reports rp ON rp.appointment_id = a.id
       WHERE a.farmer_id = $1
       ORDER BY a.appointment_date DESC, a.created_at DESC`,
      [req.user.farmerId]
    );

    return res.status(200).json({
      success: true,
      data: { appointments: result.rows },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/v1/appointments
 * Books a new soil-testing appointment with row-level locking to prevent overbooking
 * and double-booking.
 */
async function createAppointment(req, res, next) {
  const client = await pool.connect();
  try {
    const {
      farmId,
      labId,
      testPackage,
      appointmentDate,
      timeSlot,
      collectionType,
      pickupAddress = null,
    } = req.body;

    const isoDate = toIsoDateString(appointmentDate);

    await client.query('BEGIN');

    // 1. Verify farm ownership
    const farmRes = await client.query(
      `SELECT id, farm_name FROM farms
       WHERE id = $1 AND farmer_id = $2 AND is_archived = FALSE`,
      [Number(farmId), req.user.farmerId]
    );
    if (farmRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Selected farm not found or does not belong to your account.',
      });
    }

    // 2. Lock the laboratory row to serialize concurrent bookings for this lab
    const labRes = await client.query(
      `SELECT id, user_id AS lab_user_id, lab_name, verification_status,
              daily_capacity, base_fee, available_time_slots, available_weekdays, unavailable_dates
       FROM laboratories
       WHERE id = $1
       FOR UPDATE`,
      [Number(labId)]
    );
    if (labRes.rows.length === 0 || labRes.rows[0].verification_status !== 'approved') {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Approved laboratory not found.',
      });
    }

    const lab = labRes.rows[0];

    // 3. Validate date & time slot availability on backend
    const availability = validateLabDateAndSlot(lab, isoDate, timeSlot);
    if (!availability.valid) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: availability.message,
      });
    }

    // 4. Prevent overbooking (daily capacity check under FOR UPDATE lock)
    const capRes = await client.query(
      `SELECT COUNT(*)::int AS booked_count
       FROM appointments
       WHERE lab_id = $1
         AND appointment_date = $2
         AND status NOT IN ('cancelled', 'rejected')`,
      [lab.id, isoDate]
    );
    if (capRes.rows[0].booked_count >= lab.daily_capacity) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'Selected laboratory has reached its daily testing capacity for this date.',
      });
    }

    // 5. Prevent double-booking for the same farm, date & time slot
    const dupRes = await client.query(
      `SELECT 1 FROM appointments
       WHERE farm_id = $1
         AND appointment_date = $2
         AND time_slot = $3
         AND status NOT IN ('cancelled', 'rejected')
       LIMIT 1`,
      [Number(farmId), isoDate, timeSlot]
    );
    if (dupRes.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'This farm already has an active appointment for the selected date and time slot.',
      });
    }

    const bookingCode = generateBookingCode();
    const insertRes = await client.query(
      `INSERT INTO appointments (
         booking_code, farmer_id, farm_id, lab_id, test_package,
         appointment_date, time_slot, collection_type, pickup_address, status, total_fee
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending', $10)
       RETURNING id, booking_code, farmer_id, farm_id, lab_id, test_package,
                 to_char(appointment_date, 'YYYY-MM-DD') AS appointment_date,
                 time_slot, collection_type, pickup_address, status, total_fee, created_at`,
      [
        bookingCode,
        req.user.farmerId,
        Number(farmId),
        lab.id,
        testPackage.trim(),
        isoDate,
        timeSlot,
        collectionType,
        collectionType === 'field_pickup' && pickupAddress ? pickupAddress.trim() : null,
        lab.base_fee,
      ]
    );

    const appointment = insertRes.rows[0];

    // 6. Send booking confirmation notifications to farmer & laboratory
    await client.query(
      `INSERT INTO notifications (user_id, title, message, notification_type, reference_id)
       VALUES
         ($1, 'Booking Submitted', $2, 'appointment', $3),
         ($4, 'New Appointment Request', $5, 'appointment', $3)`,
      [
        req.user.id,
        `Your booking ${bookingCode} for ${farmRes.rows[0].farm_name} at ${lab.lab_name} on ${isoDate} (${timeSlot}) is pending lab confirmation.`,
        appointment.id,
        lab.lab_user_id,
        `New booking request ${bookingCode} from ${req.user.fullName} for ${isoDate} (${timeSlot}).`,
      ]
    );

    await client.query('COMMIT');
    return res.status(201).json({
      success: true,
      message: `Appointment booked successfully! Booking ID: ${bookingCode}`,
      data: { appointment },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'This farm already has an active appointment for the selected date and time slot.',
      });
    }
    return next(err);
  } finally {
    client.release();
  }
}

/**
 * PATCH /api/v1/appointments/:id/reschedule
 */
async function rescheduleAppointment(req, res, next) {
  const client = await pool.connect();
  try {
    const appointmentId = Number(req.params.id);
    if (!Number.isInteger(appointmentId) || appointmentId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid appointment ID.' });
    }

    const { appointmentDate, timeSlot } = req.body;
    const isoDate = toIsoDateString(appointmentDate);

    await client.query('BEGIN');

    const apptRes = await client.query(
      `SELECT a.id, a.booking_code, a.farm_id, a.lab_id, a.status
       FROM appointments a
       WHERE a.id = $1 AND a.farmer_id = $2`,
      [appointmentId, req.user.farmerId]
    );
    if (apptRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    const appt = apptRes.rows[0];
    if (!['pending', 'confirmed'].includes(appt.status)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: `Cannot reschedule an appointment with status '${appt.status}'.`,
      });
    }

    const labRes = await client.query(
      `SELECT id, user_id AS lab_user_id, lab_name, verification_status,
              daily_capacity, available_time_slots, available_weekdays, unavailable_dates
       FROM laboratories
       WHERE id = $1
       FOR UPDATE`,
      [appt.lab_id]
    );
    const lab = labRes.rows[0];

    const availability = validateLabDateAndSlot(lab, isoDate, timeSlot);
    if (!availability.valid) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: availability.message });
    }

    const capRes = await client.query(
      `SELECT COUNT(*)::int AS booked_count
       FROM appointments
       WHERE lab_id = $1
         AND appointment_date = $2
         AND id <> $3
         AND status NOT IN ('cancelled', 'rejected')`,
      [lab.id, isoDate, appointmentId]
    );
    if (capRes.rows[0].booked_count >= lab.daily_capacity) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'Selected laboratory has reached its daily testing capacity for this date.',
      });
    }

    const dupRes = await client.query(
      `SELECT 1 FROM appointments
       WHERE farm_id = $1
         AND appointment_date = $2
         AND time_slot = $3
         AND id <> $4
         AND status NOT IN ('cancelled', 'rejected')
       LIMIT 1`,
      [appt.farm_id, isoDate, timeSlot, appointmentId]
    );
    if (dupRes.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'This farm already has another active appointment at the selected date and time slot.',
      });
    }

    const updatedRes = await client.query(
      `UPDATE appointments
       SET appointment_date = $1,
           time_slot = $2,
           status = 'pending',
           updated_at = NOW()
       WHERE id = $3
       RETURNING id, booking_code, farmer_id, farm_id, lab_id, test_package,
                 to_char(appointment_date, 'YYYY-MM-DD') AS appointment_date,
                 time_slot, collection_type, pickup_address, status, total_fee, updated_at`,
      [isoDate, timeSlot, appointmentId]
    );

    await client.query(
      `INSERT INTO notifications (user_id, title, message, notification_type, reference_id)
       VALUES
         ($1, 'Appointment Rescheduled', $2, 'appointment', $3),
         ($4, 'Appointment Reschedule Request', $5, 'appointment', $3)`,
      [
        req.user.id,
        `Booking ${appt.booking_code} has been rescheduled to ${isoDate} (${timeSlot}).`,
        appointmentId,
        lab.lab_user_id,
        `Booking ${appt.booking_code} was rescheduled to ${isoDate} (${timeSlot}) and awaits confirmation.`,
      ]
    );

    await client.query('COMMIT');
    return res.status(200).json({
      success: true,
      message: 'Appointment rescheduled successfully.',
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
 * PATCH /api/v1/appointments/:id/cancel
 */
async function cancelAppointment(req, res, next) {
  const client = await pool.connect();
  try {
    const appointmentId = Number(req.params.id);
    if (!Number.isInteger(appointmentId) || appointmentId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid appointment ID.' });
    }

    const reason = req.body?.reason ? String(req.body.reason).trim() : 'Cancelled by farmer';

    await client.query('BEGIN');

    const apptRes = await client.query(
      `SELECT a.id, a.booking_code, a.status, l.user_id AS lab_user_id, l.lab_name
       FROM appointments a
       JOIN laboratories l ON l.id = a.lab_id
       WHERE a.id = $1 AND a.farmer_id = $2`,
      [appointmentId, req.user.farmerId]
    );
    if (apptRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    const appt = apptRes.rows[0];
    if (!['pending', 'confirmed'].includes(appt.status)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an appointment with status '${appt.status}'.`,
      });
    }

    const updatedRes = await client.query(
      `UPDATE appointments
       SET status = 'cancelled',
           status_reason = $1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING id, booking_code, farmer_id, farm_id, lab_id, test_package,
                 to_char(appointment_date, 'YYYY-MM-DD') AS appointment_date,
                 time_slot, collection_type, pickup_address, status, status_reason, total_fee, updated_at`,
      [reason, appointmentId]
    );

    await dispatchNotification({
      dbClient: client,
      userId: req.user.id,
      title: 'Appointment Cancelled',
      message: `Your booking ${appt.booking_code} has been cancelled.`,
      notificationType: 'appointment',
      eventType: 'appointment_cancelled',
      referenceId: appointmentId,
    });

    await dispatchNotification({
      dbClient: client,
      userId: appt.lab_user_id,
      title: 'Appointment Cancelled by Farmer',
      message: `Booking ${appt.booking_code} was cancelled by the farmer (${reason}).`,
      notificationType: 'appointment',
      eventType: 'appointment_cancelled',
      referenceId: appointmentId,
    });

    await client.query('COMMIT');
    return res.status(200).json({
      success: true,
      message: 'Appointment cancelled successfully.',
      data: { appointment: updatedRes.rows[0] },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
}

module.exports = {
  searchLabs,
  getLabAvailability,
  getMyAppointments,
  createAppointment,
  rescheduleAppointment,
  cancelAppointment,
};
