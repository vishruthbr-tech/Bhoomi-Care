const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

function signToken(user) {
  return jwt.sign(
    { userId: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

/**
 * POST /api/v1/auth/register
 * Open public registration for Farmers only.
 * Laboratories must apply via POST /api/v1/auth/lab-application.
 * Admin registration is strictly blocked.
 */
async function register(req, res, next) {
  const {
    fullName,
    email,
    phone,
    password,
    role = 'farmer',
    village,
    district,
    state,
    pincode,
  } = req.body;

  if (role === 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Administrator accounts cannot be created through public registration.',
    });
  }

  if (role !== 'farmer') {
    return res.status(400).json({
      success: false,
      message: 'Laboratories must submit an application via the Laboratory Application process.',
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const normalizedPhone = phone.trim();

  const client = await pool.connect();
  try {
    const dupRes = await client.query(
      `SELECT email, phone FROM users WHERE LOWER(email) = $1 OR phone = $2`,
      [normalizedEmail, normalizedPhone]
    );
    if (dupRes.rows.length > 0) {
      const existing = dupRes.rows[0];
      if (existing.email.toLowerCase() === normalizedEmail) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email address already exists.',
        });
      }
      return res.status(409).json({
        success: false,
        message: 'An account with this phone number already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    await client.query('BEGIN');

    const userInsert = await client.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, 'farmer', TRUE)
       RETURNING id, full_name, email, phone, role, is_active`,
      [fullName.trim(), normalizedEmail, normalizedPhone, passwordHash]
    );
    const createdUser = userInsert.rows[0];

    const farmerInsert = await client.query(
      `INSERT INTO farmers (user_id, village, district, state, pincode)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, district, state`,
      [
        createdUser.id,
        village ? village.trim() : null,
        district.trim(),
        state.trim(),
        pincode ? pincode.trim() : null,
      ]
    );

    await client.query('COMMIT');

    const token = signToken(createdUser);
    const userPayload = {
      id: createdUser.id,
      fullName: createdUser.full_name,
      email: createdUser.email,
      phone: createdUser.phone,
      role: createdUser.role,
      farmerId: farmerInsert.rows[0].id,
      district: farmerInsert.rows[0].district,
      state: farmerInsert.rows[0].state,
    };

    return res.status(201).json({
      success: true,
      message: 'Farmer account registered successfully.',
      data: {
        token,
        user: userPayload,
      },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
}

/**
 * POST /api/v1/auth/lab-application
 * Separate Laboratory Application process requiring lab details, registration info,
 * contact details, location, and a supporting document. Stored with status = 'pending'.
 */
async function submitLabApplication(req, res, next) {
  const {
    fullName,
    email,
    phone,
    password,
    labName,
    licenseNumber,
    address,
    district,
    state,
    dailyCapacity,
    baseFee,
  } = req.body;

  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: 'Supporting accreditation or license document (PDF, JPG, or PNG) is required.',
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const normalizedPhone = phone.trim();
  const capacityVal = dailyCapacity ? Number(dailyCapacity) : 15;
  const feeVal = baseFee !== undefined && baseFee !== '' ? Number(baseFee) : 250;

  const client = await pool.connect();
  try {
    const dupRes = await client.query(
      `SELECT email, phone FROM users WHERE LOWER(email) = $1 OR phone = $2`,
      [normalizedEmail, normalizedPhone]
    );
    if (dupRes.rows.length > 0) {
      const existing = dupRes.rows[0];
      if (existing.email.toLowerCase() === normalizedEmail) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email address already exists.',
        });
      }
      return res.status(409).json({
        success: false,
        message: 'An account with this phone number already exists.',
      });
    }

    const licDup = await client.query(
      `SELECT id FROM laboratories WHERE LOWER(license_number) = $1`,
      [licenseNumber.trim().toLowerCase()]
    );
    if (licDup.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'A laboratory with this license number is already registered.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const docUrl = `/uploads/${req.file.filename}`;

    await client.query('BEGIN');

    const userInsert = await client.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, 'lab', TRUE)
       RETURNING id, full_name, email, phone, role, is_active`,
      [fullName.trim(), normalizedEmail, normalizedPhone, passwordHash]
    );
    const createdUser = userInsert.rows[0];

    const labInsert = await client.query(
      `INSERT INTO laboratories (
         user_id, lab_name, license_number, accreditation_doc_url, address,
         district, state, contact_phone, daily_capacity, base_fee, verification_status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending')
       RETURNING id, lab_name, license_number, accreditation_doc_url, verification_status`,
      [
        createdUser.id,
        labName.trim(),
        licenseNumber.trim(),
        docUrl,
        address.trim(),
        district.trim(),
        state.trim(),
        normalizedPhone,
        capacityVal,
        feeVal,
      ]
    );

    await client.query('COMMIT');

    const token = signToken(createdUser);
    return res.status(201).json({
      success: true,
      message:
        'Laboratory application submitted successfully and is pending administrator approval.',
      data: {
        token,
        user: {
          id: createdUser.id,
          fullName: createdUser.full_name,
          email: createdUser.email,
          phone: createdUser.phone,
          role: createdUser.role,
          labId: labInsert.rows[0].id,
          labName: labInsert.rows[0].lab_name,
          licenseNumber: labInsert.rows[0].license_number,
          accreditationDocUrl: labInsert.rows[0].accreditation_doc_url,
          verificationStatus: labInsert.rows[0].verification_status,
        },
      },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
}

/**
 * POST /api/v1/auth/login
 * Authenticates Farmer, Laboratory, or Administrator via email or phone.
 */
async function login(req, res, next) {
  try {
    const identifier = req.body.identifier.trim();
    const { password } = req.body;

    const userRes = await pool.query(
      `SELECT id, full_name, email, phone, password_hash, role, is_active
       FROM users
       WHERE LOWER(email) = LOWER($1) OR phone = $1`,
      [identifier]
    );

    if (userRes.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email/phone or password.',
      });
    }

    const user = userRes.rows[0];
    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        message: 'Your account is deactivated. Please contact the administrator.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email/phone or password.',
      });
    }

    const userPayload = {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      phone: user.phone,
      role: user.role,
    };

    if (user.role === 'lab') {
      const labRes = await pool.query(
        `SELECT id, lab_name, verification_status, rejection_reason
         FROM laboratories
         WHERE user_id = $1`,
        [user.id]
      );
      if (labRes.rows.length > 0) {
        userPayload.labId = labRes.rows[0].id;
        userPayload.labName = labRes.rows[0].lab_name;
        userPayload.verificationStatus = labRes.rows[0].verification_status;
        userPayload.rejectionReason = labRes.rows[0].rejection_reason;
      }
    } else if (user.role === 'farmer') {
      const farmerRes = await pool.query(
        `SELECT id, district, state FROM farmers WHERE user_id = $1`,
        [user.id]
      );
      if (farmerRes.rows.length > 0) {
        userPayload.farmerId = farmerRes.rows[0].id;
        userPayload.district = farmerRes.rows[0].district;
        userPayload.state = farmerRes.rows[0].state;
      }
    }

    const token = signToken(user);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: {
        token,
        user: userPayload,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/auth/me
 */
function getMe(req, res) {
  return res.status(200).json({
    success: true,
    data: { user: req.user },
  });
}

/**
 * POST /api/v1/auth/logout
 */
function logout(_req, res) {
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
}

/**
 * POST /api/v1/auth/forgot-password
 * Generates a 30-minute reset token and stores its SHA-256 hash in PostgreSQL.
 */
async function forgotPassword(req, res, next) {
  try {
    const email = req.body.email.trim().toLowerCase();
    const userRes = await pool.query(
      `SELECT id, is_active FROM users WHERE LOWER(email) = $1`,
      [email]
    );

    if (userRes.rows.length === 0 || !userRes.rows[0].is_active) {
      return res.status(200).json({
        success: true,
        message: 'If an active account exists for that email, a password reset token has been generated.',
      });
    }

    const rawToken = crypto.randomBytes(20).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    await pool.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '30 minutes')`,
      [userRes.rows[0].id, tokenHash]
    );

    const responseData = {};
    if (process.env.NODE_ENV !== 'production') {
      responseData.devResetToken = rawToken;
    }

    return res.status(200).json({
      success: true,
      message: 'If an active account exists for that email, a password reset token has been generated.',
      data: responseData,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/v1/auth/reset-password
 * Validates reset token, updates bcrypt password hash, and marks token as used.
 */
async function resetPassword(req, res, next) {
  const { token, newPassword } = req.body;
  const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');

  const client = await pool.connect();
  try {
    const tokenRes = await client.query(
      `SELECT id, user_id
       FROM password_reset_tokens
       WHERE token_hash = $1
         AND used_at IS NULL
         AND expires_at > NOW()
       ORDER BY created_at DESC
       LIMIT 1`,
      [tokenHash]
    );

    if (tokenRes.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Reset token is invalid or has expired.',
      });
    }

    const { id: tokenId, user_id: userId } = tokenRes.rows[0];
    const passwordHash = await bcrypt.hash(newPassword, 10);

    await client.query('BEGIN');
    await client.query(
      `UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2`,
      [passwordHash, userId]
    );
    await client.query(
      `UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1`,
      [tokenId]
    );
    await client.query('COMMIT');

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully. You can now log in.',
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
}

module.exports = {
  register,
  submitLabApplication,
  login,
  getMe,
  logout,
  forgotPassword,
  resetPassword,
};

