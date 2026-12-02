const express = require('express');
const { body } = require('express-validator');
const validateRequest = require('../middleware/validateRequest');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const {
  searchLabs,
  getLabAvailability,
  getMyAppointments,
  createAppointment,
  rescheduleAppointment,
  cancelAppointment,
} = require('../controllers/appointmentController');

const router = express.Router();

// Public lab directory & availability endpoints
router.get('/labs', searchLabs);
router.get('/labs/:labId/availability', getLabAvailability);

// Farmer-only booking & management endpoints
const createBookingValidation = [
  body('farmId').isInt({ gt: 0 }).withMessage('Valid farm selection is required'),
  body('labId').isInt({ gt: 0 }).withMessage('Valid laboratory selection is required'),
  body('testPackage').trim().notEmpty().withMessage('Test package is required').isLength({ max: 80 }),
  body('appointmentDate')
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('Appointment date must be in YYYY-MM-DD format'),
  body('timeSlot').trim().notEmpty().withMessage('Time slot is required').isLength({ max: 30 }),
  body('collectionType')
    .isIn(['drop_off', 'field_pickup'])
    .withMessage('Collection type must be drop_off or field_pickup'),
  body('pickupAddress')
    .if(body('collectionType').equals('field_pickup'))
    .trim()
    .notEmpty()
    .withMessage('Pickup address is required for field pickup'),
];

const rescheduleValidation = [
  body('appointmentDate')
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('Appointment date must be in YYYY-MM-DD format'),
  body('timeSlot').trim().notEmpty().withMessage('Time slot is required').isLength({ max: 30 }),
];

router.get('/my', authenticateToken, authorizeRoles('farmer'), getMyAppointments);
router.post(
  '/',
  authenticateToken,
  authorizeRoles('farmer'),
  createBookingValidation,
  validateRequest,
  createAppointment
);
router.patch(
  '/:id/reschedule',
  authenticateToken,
  authorizeRoles('farmer'),
  rescheduleValidation,
  validateRequest,
  rescheduleAppointment
);
router.patch('/:id/cancel', authenticateToken, authorizeRoles('farmer'), cancelAppointment);

module.exports = router;
