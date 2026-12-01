const express = require('express');
const { body } = require('express-validator');
const validateRequest = require('../middleware/validateRequest');
const { authenticateToken } = require('../middleware/authMiddleware');
const { uploadAccreditationDoc } = require('../middleware/uploadMiddleware');
const {
  register,
  submitLabApplication,
  login,
  getMe,
  logout,
  forgotPassword,
  resetPassword,
} = require('../controllers/authController');

const router = express.Router();

// Open public registration for Farmers
router.post(
  '/register',
  [
    body('fullName').trim().notEmpty().withMessage('Full name is required'),
    body('email').trim().isEmail().withMessage('Valid email is required'),
    body('phone')
      .trim()
      .matches(/^[0-9]{10,15}$/)
      .withMessage('Phone number must be 10 to 15 digits'),
    body('password')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters'),
    body('district').trim().notEmpty().withMessage('District is required'),
    body('state').trim().notEmpty().withMessage('State is required'),
  ],
  validateRequest,
  register
);

// Separate Laboratory Application (multipart/form-data with supporting document)
router.post(
  '/lab-application',
  uploadAccreditationDoc,
  [
    body('fullName').trim().notEmpty().withMessage('Contact person full name is required'),
    body('email').trim().isEmail().withMessage('Valid email is required'),
    body('phone')
      .trim()
      .matches(/^[0-9]{10,15}$/)
      .withMessage('Contact phone must be 10 to 15 digits'),
    body('password')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters'),
    body('labName').trim().notEmpty().withMessage('Laboratory name is required'),
    body('licenseNumber').trim().notEmpty().withMessage('License / registration number is required'),
    body('address').trim().notEmpty().withMessage('Laboratory address is required'),
    body('district').trim().notEmpty().withMessage('District is required'),
    body('state').trim().notEmpty().withMessage('State is required'),
    body('dailyCapacity')
      .optional({ checkFalsy: true })
      .isInt({ min: 1 })
      .withMessage('Daily capacity must be at least 1'),
    body('baseFee')
      .optional({ checkFalsy: true })
      .isFloat({ min: 0 })
      .withMessage('Base fee must be 0 or greater'),
  ],
  validateRequest,
  submitLabApplication
);

router.post(
  '/login',
  [
    body('identifier').trim().notEmpty().withMessage('Email or phone number is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validateRequest,
  login
);

router.get('/me', authenticateToken, getMe);
router.post('/logout', authenticateToken, logout);

router.post(
  '/forgot-password',
  [body('email').trim().isEmail().withMessage('Valid email is required')],
  validateRequest,
  forgotPassword
);

router.post(
  '/reset-password',
  [
    body('token').trim().notEmpty().withMessage('Reset token is required'),
    body('newPassword')
      .isLength({ min: 8 })
      .withMessage('New password must be at least 8 characters'),
  ],
  validateRequest,
  resetPassword
);

module.exports = router;
