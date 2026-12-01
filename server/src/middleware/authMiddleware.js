const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

/**
 * Verifies JWT Bearer token and loads the current user from PostgreSQL.
 */
async function authenticateToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication token is missing.',
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const userRes = await pool.query(
      `SELECT id, full_name, email, phone, role, is_active
       FROM users
       WHERE id = $1`,
      [decoded.userId]
    );

    if (userRes.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'User account no longer exists.',
      });
    }

    const user = userRes.rows[0];
    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Contact support.',
      });
    }

    const authUser = {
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
        authUser.labId = labRes.rows[0].id;
        authUser.labName = labRes.rows[0].lab_name;
        authUser.verificationStatus = labRes.rows[0].verification_status;
        authUser.rejectionReason = labRes.rows[0].rejection_reason;
      }
    } else if (user.role === 'farmer') {
      const farmerRes = await pool.query(
        `SELECT id, district, state
         FROM farmers
         WHERE user_id = $1`,
        [user.id]
      );
      if (farmerRes.rows.length > 0) {
        authUser.farmerId = farmerRes.rows[0].id;
        authUser.district = farmerRes.rows[0].district;
        authUser.state = farmerRes.rows[0].state;
      }
    }

    req.user = authUser;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please log in again.',
      });
    }
    return res.status(401).json({
      success: false,
      message: 'Invalid authentication token.',
    });
  }
}

/**
 * Restricts route access to one or more specified roles.
 */
function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }

    return next();
  };
}

/**
 * Ensures a laboratory account has been approved by an Administrator.
 */
function requireApprovedLab(req, res, next) {
  if (!req.user || req.user.role !== 'lab') {
    return res.status(403).json({
      success: false,
      message: 'Laboratory role required.',
    });
  }

  if (req.user.verificationStatus !== 'approved') {
    return res.status(403).json({
      success: false,
      message: `Laboratory account is ${req.user.verificationStatus || 'pending'}. Administrator approval is required.`,
    });
  }

  return next();
}

module.exports = {
  authenticateToken,
  authorizeRoles,
  requireApprovedLab,
};

