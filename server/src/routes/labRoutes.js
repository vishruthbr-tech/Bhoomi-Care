const express = require('express');
const { body } = require('express-validator');
const validateRequest = require('../middleware/validateRequest');
const {
  authenticateToken,
  authorizeRoles,
  requireApprovedLab,
} = require('../middleware/authMiddleware');
const {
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
} = require('../controllers/labController');

const router = express.Router();

// All routes require an authenticated laboratory account
router.use(authenticateToken, authorizeRoles('lab'));

const profileValidation = [
  body('labName').trim().notEmpty().withMessage('Laboratory name is required').isLength({ max: 150 }),
  body('contactPhone')
    .trim()
    .matches(/^[0-9+\-\s]{7,20}$/)
    .withMessage('Valid contact phone number is required'),
  body('address').trim().notEmpty().withMessage('Address is required'),
  body('district').trim().notEmpty().withMessage('District is required').isLength({ max: 100 }),
  body('state').trim().notEmpty().withMessage('State is required').isLength({ max: 100 }),
  body('latitude')
    .optional({ nullable: true, checkFalsy: true })
    .isFloat({ min: -90, max: 90 })
    .withMessage('Latitude must be between -90 and 90'),
  body('longitude')
    .optional({ nullable: true, checkFalsy: true })
    .isFloat({ min: -180, max: 180 })
    .withMessage('Longitude must be between -180 and 180'),
  body('dailyCapacity')
    .isInt({ min: 1, max: 1000 })
    .withMessage('Daily sample capacity must be at least 1'),
  body('baseFee')
    .isFloat({ min: 0, max: 100000 })
    .withMessage('Base fee must be 0 or greater'),
  body('servicesOffered')
    .optional()
    .isArray()
    .withMessage('Services offered must be a list'),
];

const decisionValidation = [
  body('decision')
    .isIn(['accept', 'reject'])
    .withMessage('Decision must be accept or reject'),
  body('reason').optional({ nullable: true }).trim().isLength({ max: 500 }),
];

const sampleValidation = [
  body('sampleCode').trim().notEmpty().withMessage('Sample code is required').isLength({ max: 30 }),
  body('collectorName').optional({ nullable: true }).trim().isLength({ max: 120 }),
  body('sampleCondition')
    .isIn(SAMPLE_CONDITIONS)
    .withMessage(`Sample condition must be one of: ${SAMPLE_CONDITIONS.join(', ')}`),
  body('nextStatus')
    .optional()
    .isIn(['sample_collected', 'testing'])
    .withMessage('Next status must be sample_collected or testing'),
  body('notes').optional({ nullable: true }).trim().isLength({ max: 1000 }),
];

const resultsValidation = [
  body('action').optional().isIn(['draft', 'verify']).withMessage('Action must be draft or verify'),
  body('testedBy').optional({ nullable: true }).trim().isLength({ max: 120 }),
  body('verifiedBy').optional({ nullable: true }).trim().isLength({ max: 120 }),
  body('ph').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0, max: 14 }).withMessage('pH must be between 0 and 14'),
  body('ec').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0 }).withMessage('EC must be 0 or greater'),
  body('organicCarbon')
    .optional({ nullable: true, checkFalsy: true })
    .isFloat({ min: 0, max: 100 })
    .withMessage('Organic carbon must be between 0 and 100'),
  body('nitrogen').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0 }).withMessage('Nitrogen must be 0 or greater'),
  body('phosphorus').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0 }).withMessage('Phosphorus must be 0 or greater'),
  body('potassium').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0 }).withMessage('Potassium must be 0 or greater'),
  body('sulphur').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0 }),
  body('zinc').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0 }),
  body('iron').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0 }),
  body('boron').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0 }),
  body('additionalParameters').optional().isArray(),
];

const publishReportValidation = [
  body('healthScore')
    .isInt({ min: 0, max: 100 })
    .withMessage('Health score must be an integer between 0 and 100'),
  body('overallStatus')
    .isIn(OVERALL_STATUSES)
    .withMessage(`Overall status must be one of: ${OVERALL_STATUSES.join(', ')}`),
  body('labRemarks').optional({ nullable: true }).trim().isLength({ max: 1500 }),
];

// Status & profile routes (allowed while pending/rejected)
router.get('/dashboard', getDashboard);
router.get('/profile', getProfile);
router.put('/profile', profileValidation, validateRequest, updateProfile);
router.put(
  '/availability',
  [
    body('dailyCapacity').isInt({ min: 1, max: 1000 }).withMessage('Daily capacity must be at least 1'),
    body('availableTimeSlots').isArray({ min: 1 }).withMessage('At least one time slot is required'),
    body('availableWeekdays').isArray({ min: 1 }).withMessage('At least one weekday is required'),
    body('unavailableDates').optional().isArray(),
  ],
  validateRequest,
  updateAvailability
);

// Operational routes (strictly blocked for unapproved labs)
router.get('/appointments', requireApprovedLab, listAppointments);
router.patch(
  '/appointments/:id/decision',
  requireApprovedLab,
  decisionValidation,
  validateRequest,
  decideAppointment
);
router.put(
  '/appointments/:id/sample',
  requireApprovedLab,
  sampleValidation,
  validateRequest,
  upsertSample
);
router.get('/appointments/:id/results', requireApprovedLab, getTestResults);
router.post(
  '/appointments/:id/results',
  requireApprovedLab,
  resultsValidation,
  validateRequest,
  saveTestResults
);
router.post(
  '/appointments/:id/publish-report',
  requireApprovedLab,
  publishReportValidation,
  validateRequest,
  publishReport
);

module.exports = router;
