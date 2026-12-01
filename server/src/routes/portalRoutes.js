const express = require('express');
const { body } = require('express-validator');
const { pool } = require('../config/db');
const validateRequest = require('../middleware/validateRequest');
const {
  authenticateToken,
  authorizeRoles,
  requireApprovedLab,
} = require('../middleware/authMiddleware');

const router = express.Router();

// Farmer-only dashboard summary
router.get(
  '/farmer/dashboard',
  authenticateToken,
  authorizeRoles('farmer'),
  async (req, res, next) => {
    try {
      const farmsRes = await pool.query(
        `SELECT COUNT(*)::int AS farm_count FROM farms WHERE farmer_id = $1 AND is_archived = FALSE`,
        [req.user.farmerId]
      );
      const apptRes = await pool.query(
        `SELECT COUNT(*)::int AS appointment_count FROM appointments WHERE farmer_id = $1`,
        [req.user.farmerId]
      );

      res.status(200).json({
        success: true,
        data: {
          user: req.user,
          stats: {
            farms: farmsRes.rows[0].farm_count,
            appointments: apptRes.rows[0].appointment_count,
          },
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// Laboratory status dashboard (accessible while pending so lab can check application status)
router.get(
  '/lab/dashboard',
  authenticateToken,
  authorizeRoles('lab'),
  async (req, res, next) => {
    try {
      const apptRes = await pool.query(
        `SELECT COUNT(*)::int AS appointment_count FROM appointments WHERE lab_id = $1`,
        [req.user.labId]
      );

      res.status(200).json({
        success: true,
        data: {
          user: req.user,
          verificationStatus: req.user.verificationStatus,
          stats: {
            appointments: apptRes.rows[0].appointment_count,
          },
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// Approved-lab-only management endpoints (strictly blocked for pending/rejected/suspended labs)
router.get(
  '/lab/operations',
  authenticateToken,
  authorizeRoles('lab'),
  requireApprovedLab,
  (req, res) => {
    res.status(200).json({
      success: true,
      message: 'Verified laboratory operations unlocked.',
      data: { labId: req.user.labId },
    });
  }
);

router.get(
  '/lab/appointments',
  authenticateToken,
  authorizeRoles('lab'),
  requireApprovedLab,
  async (req, res, next) => {
    try {
      const appts = await pool.query(
        `SELECT a.id, a.booking_code, a.appointment_date, a.time_slot, a.status,
                fm.farm_name, u.full_name AS farmer_name
         FROM appointments a
         JOIN farms fm ON fm.id = a.farm_id
         JOIN farmers f ON f.id = a.farmer_id
         JOIN users u ON u.id = f.user_id
         WHERE a.lab_id = $1
         ORDER BY a.appointment_date DESC`,
        [req.user.labId]
      );
      res.status(200).json({ success: true, data: { appointments: appts.rows } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/lab/results',
  authenticateToken,
  authorizeRoles('lab'),
  requireApprovedLab,
  (req, res) => {
    res.status(200).json({
      success: true,
      message: 'Verified laboratory authorized to enter soil test results.',
    });
  }
);

router.post(
  '/lab/reports',
  authenticateToken,
  authorizeRoles('lab'),
  requireApprovedLab,
  (req, res) => {
    res.status(200).json({
      success: true,
      message: 'Verified laboratory authorized to publish soil reports.',
    });
  }
);

// Admin-only dashboard & laboratory applications review queue
router.get(
  '/admin/dashboard',
  authenticateToken,
  authorizeRoles('admin'),
  async (req, res, next) => {
    try {
      const counts = await pool.query(`
        SELECT
          (SELECT COUNT(*)::int FROM users WHERE role = 'farmer') AS farmers,
          (SELECT COUNT(*)::int FROM laboratories WHERE verification_status = 'approved') AS approved_labs,
          (SELECT COUNT(*)::int FROM laboratories WHERE verification_status = 'pending') AS pending_labs
      `);
      const labsRes = await pool.query(`
        SELECT l.id, l.lab_name, l.license_number, l.accreditation_doc_url,
               l.address, l.district, l.state, l.contact_phone,
               l.daily_capacity, l.base_fee, l.verification_status,
               l.rejection_reason, l.created_at,
               u.full_name AS owner_name, u.email
        FROM laboratories l
        JOIN users u ON u.id = l.user_id
        ORDER BY
          CASE WHEN l.verification_status = 'pending' THEN 0 ELSE 1 END,
          l.created_at DESC
      `);

      res.status(200).json({
        success: true,
        data: {
          user: req.user,
          stats: counts.rows[0],
          laboratories: labsRes.rows,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// Admin-only laboratory approval/rejection
router.patch(
  '/admin/labs/:id/verify',
  authenticateToken,
  authorizeRoles('admin'),
  [
    body('status')
      .isIn(['approved', 'rejected', 'suspended'])
      .withMessage('Status must be approved, rejected, or suspended'),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const labId = Number(req.params.id);
      const { status, rejectionReason } = req.body;

      const updated = await pool.query(
        `UPDATE laboratories
         SET verification_status = $1,
             rejection_reason = $2,
             verified_by = $3,
             verified_at = NOW()
         WHERE id = $4
         RETURNING id, lab_name, verification_status, rejection_reason`,
        [
          status,
          status === 'rejected' ? rejectionReason || 'Application requirements not met.' : null,
          req.user.id,
          labId,
        ]
      );

      if (updated.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Laboratory application not found.',
        });
      }

      await pool.query(
        `INSERT INTO audit_logs (actor_id, actor_role, action, target_type, target_id, details)
         VALUES ($1, 'admin', $2, 'laboratories', $3, $4)`,
        [
          req.user.id,
          `LAB_${status.toUpperCase()}`,
          labId,
          JSON.stringify({ status, rejectionReason: updated.rows[0].rejection_reason }),
        ]
      );

      return res.status(200).json({
        success: true,
        message: `Laboratory application ${status}.`,
        data: { laboratory: updated.rows[0] },
      });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
