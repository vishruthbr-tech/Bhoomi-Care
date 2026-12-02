const express = require('express');
const { body } = require('express-validator');
const validateRequest = require('../middleware/validateRequest');
const {
  authenticateToken,
  authorizeRoles,
  requireApprovedLab,
} = require('../middleware/authMiddleware');
const {
  SAMPLE_WORKFLOW_STATUSES,
  registerSample,
  scanSample,
  updateSampleStatus,
  trackFarmerSample,
} = require('../controllers/sampleController');

const router = express.Router();

// Farmer sample tracking (read-only, own samples only)
router.get(
  '/:code/track',
  authenticateToken,
  authorizeRoles('farmer'),
  trackFarmerSample
);

// Approved laboratory staff only for QR registration, scanning, and status updates
router.post(
  '/register',
  authenticateToken,
  authorizeRoles('lab'),
  requireApprovedLab,
  [
    body('appointmentId').isInt({ gt: 0 }).withMessage('Valid appointment ID is required'),
    body('collectorName').optional({ nullable: true }).trim().isLength({ max: 120 }),
    body('notes').optional({ nullable: true }).trim().isLength({ max: 1000 }),
  ],
  validateRequest,
  registerSample
);

router.get(
  '/scan/:code',
  authenticateToken,
  authorizeRoles('lab'),
  requireApprovedLab,
  scanSample
);

router.patch(
  '/:code/status',
  authenticateToken,
  authorizeRoles('lab'),
  requireApprovedLab,
  [
    body('status')
      .isIn(SAMPLE_WORKFLOW_STATUSES)
      .withMessage(`Status must be one of: ${SAMPLE_WORKFLOW_STATUSES.join(', ')}`),
    body('sampleCondition')
      .optional({ nullable: true })
      .isIn(['pending', 'acceptable', 'contaminated', 'insufficient']),
    body('collectorName').optional({ nullable: true }).trim().isLength({ max: 120 }),
    body('notes').optional({ nullable: true }).trim().isLength({ max: 1000 }),
  ],
  validateRequest,
  updateSampleStatus
);

module.exports = router;
