const express = require('express');
const { body } = require('express-validator');
const validateRequest = require('../middleware/validateRequest');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const {
  SOIL_TYPES,
  IRRIGATION_TYPES,
  getDashboard,
  getAnalytics,
  getProfile,
  updateProfile,
  listFarms,
  createFarm,
  updateFarm,
  deleteFarm,
  getReportDetail,
  listNotifications,
  listNotificationLogs,
  markNotificationRead,
  markAllNotificationsRead,
} = require('../controllers/farmerController');

const router = express.Router();

// All routes in this router require an authenticated farmer
router.use(authenticateToken, authorizeRoles('farmer'));

const profileValidation = [
  body('fullName').trim().notEmpty().withMessage('Full name is required').isLength({ max: 120 }),
  body('phone')
    .trim()
    .matches(/^[0-9+\-\s]{7,20}$/)
    .withMessage('Valid phone number is required'),
  body('district').trim().notEmpty().withMessage('District is required').isLength({ max: 100 }),
  body('state').trim().notEmpty().withMessage('State is required').isLength({ max: 100 }),
  body('village').optional({ nullable: true }).trim().isLength({ max: 100 }),
  body('pincode').optional({ nullable: true }).trim().isLength({ max: 15 }),
  body('preferredLanguage')
    .optional()
    .trim()
    .isIn(['en', 'hi', 'gu', 'mr', 'pa', 'ta', 'te', 'kn'])
    .withMessage('Unsupported language selection'),
];

const farmValidation = [
  body('farmName').trim().notEmpty().withMessage('Farm name is required').isLength({ max: 120 }),
  body('areaAcres')
    .isFloat({ gt: 0, max: 100000 })
    .withMessage('Land area must be greater than 0 acres'),
  body('district').trim().notEmpty().withMessage('District is required').isLength({ max: 100 }),
  body('state').trim().notEmpty().withMessage('State is required').isLength({ max: 100 }),
  body('village').optional({ nullable: true }).trim().isLength({ max: 100 }),
  body('soilType')
    .isIn(SOIL_TYPES)
    .withMessage(`Soil type must be one of: ${SOIL_TYPES.join(', ')}`),
  body('irrigationType')
    .isIn(IRRIGATION_TYPES)
    .withMessage(`Irrigation type must be one of: ${IRRIGATION_TYPES.join(', ')}`),
  body('previousCrop').optional({ nullable: true }).trim().isLength({ max: 80 }),
];

router.get('/dashboard', getDashboard);
router.get('/analytics', getAnalytics);

router.get('/profile', getProfile);
router.put('/profile', profileValidation, validateRequest, updateProfile);

router.get('/farms', listFarms);
router.post('/farms', farmValidation, validateRequest, createFarm);
router.put('/farms/:id', farmValidation, validateRequest, updateFarm);
router.delete('/farms/:id', deleteFarm);

router.get('/reports/:id', getReportDetail);

router.get('/notifications', listNotifications);
router.get('/notification-logs', listNotificationLogs);
router.patch('/notifications/read-all', markAllNotificationsRead);
router.patch('/notifications/:id/read', markNotificationRead);

module.exports = router;
