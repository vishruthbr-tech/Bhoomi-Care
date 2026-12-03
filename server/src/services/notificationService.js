const nodemailer = require('nodemailer');
const { pool } = require('../config/db');

async function logDelivery(db, { userId, eventType, channel, recipient, status, errorMessage = null }) {
  await db.query(
    `INSERT INTO notification_logs (user_id, event_type, channel, recipient, status, error_message)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [userId, eventType, channel, recipient || null, status, errorMessage]
  );
}

async function sendEmailChannel({ email, title, message }) {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || 'no-reply@smartsoil.org';

  if (!host || !user || !pass) {
    return { status: 'unavailable', errorMessage: 'Email SMTP credentials not configured.' };
  }
  if (!email) {
    return { status: 'unavailable', errorMessage: 'Recipient email address missing.' };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
    await transporter.sendMail({
      from,
      to: email,
      subject: `[Smart Soil] ${title}`,
      text: message,
    });
    return { status: 'sent', errorMessage: null };
  } catch (err) {
    return { status: 'failed', errorMessage: err.message || 'Email delivery failed.' };
  }
}

async function sendSmsChannel({ phone, title, message }) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;

  if (!sid || !token || !from) {
    return { status: 'unavailable', errorMessage: 'SMS provider credentials not configured.' };
  }
  if (!phone) {
    return { status: 'unavailable', errorMessage: 'Recipient phone number missing.' };
  }

  try {
    const body = new URLSearchParams({
      To: phone.startsWith('+') ? phone : `+91${phone}`,
      From: from,
      Body: `Smart Soil - ${title}: ${message}`,
    });
    const auth = Buffer.from(`${sid}:${token}`).toString('base64');
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });

    if (!res.ok) {
      const errText = await res.text();
      return { status: 'failed', errorMessage: `SMS provider error (${res.status}): ${errText.slice(0, 180)}` };
    }
    return { status: 'sent', errorMessage: null };
  } catch (err) {
    return { status: 'failed', errorMessage: err.message || 'SMS delivery failed.' };
  }
}

/**
 * Dispatches Website, Email, and SMS notifications for a user event.
 * Never throws on external Email/SMS unavailability or failure; logs all channel statuses.
 */
async function dispatchNotification({
  dbClient = null,
  userId,
  email = null,
  phone = null,
  title,
  message,
  notificationType = 'info',
  eventType = 'general',
  referenceId = null,
}) {
  const db = dbClient || pool;

  let resolvedEmail = email;
  let resolvedPhone = phone;
  if (!resolvedEmail || !resolvedPhone) {
    const userRes = await db.query(`SELECT email, phone FROM users WHERE id = $1`, [userId]);
    if (userRes.rows.length > 0) {
      resolvedEmail = resolvedEmail || userRes.rows[0].email;
      resolvedPhone = resolvedPhone || userRes.rows[0].phone;
    }
  }

  // 1. Website in-app notification (always persisted)
  const notifRes = await db.query(
    `INSERT INTO notifications (user_id, title, message, notification_type, reference_id)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [userId, title, message, notificationType, referenceId]
  );
  await logDelivery(db, {
    userId,
    eventType,
    channel: 'website',
    recipient: String(userId),
    status: 'sent',
  });

  // 2. Email & 3. SMS (non-blocking graceful handling)
  const [emailOutcome, smsOutcome] = await Promise.all([
    sendEmailChannel({ email: resolvedEmail, title, message }),
    sendSmsChannel({ phone: resolvedPhone, title, message }),
  ]);

  await logDelivery(db, {
    userId,
    eventType,
    channel: 'email',
    recipient: resolvedEmail,
    status: emailOutcome.status,
    errorMessage: emailOutcome.errorMessage,
  });

  await logDelivery(db, {
    userId,
    eventType,
    channel: 'sms',
    recipient: resolvedPhone,
    status: smsOutcome.status,
    errorMessage: smsOutcome.errorMessage,
  });

  return {
    notificationId: notifRes.rows[0].id,
    channels: {
      website: 'sent',
      email: emailOutcome.status,
      sms: smsOutcome.status,
    },
  };
}

module.exports = {
  dispatchNotification,
};
