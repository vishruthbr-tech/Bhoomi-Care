const express = require('express');
const { body } = require('express-validator');
const validateRequest = require('../middleware/validateRequest');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const { CROP_FERTILIZER_GUIDELINES, AREA_CONVERSION_TO_HECTARES } = require('../services/fertilizerCalculatorService');
const {
  getGuidelines,
  calculatePlan,
  saveCalculationHistory,
  listCalculationHistory,
  deleteCalculationHistory,
} = require('../controllers/fertilizerController');

const router = express.Router();

router.get('/guidelines', getGuidelines);

router.use(authenticateToken, authorizeRoles('farmer'));

const calculateValidation = [
  body('cropName')
    .isIn(Object.keys(CROP_FERTILIZER_GUIDELINES))
    .withMessage('Supported crop selection is required'),
  body('areaValue').isFloat({ gt: 0, max: 100000 }).withMessage('Farm area must be greater than 0'),
  body('areaUnit')
    .isIn(Object.keys(AREA_CONVERSION_TO_HECTARES))
    .withMessage('Area unit must be acres, hectares, or bigha'),
  body('nitrogen').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0 }),
  body('phosphorus').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0 }),
  body('potassium').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0 }),
  body('ph').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0, max: 14 }),
];

const saveValidation = [
  body('laboratoryMeasurements').isObject().withMessage('Laboratory measurements snapshot is required'),
  body('calculatedGuidance').isObject().withMessage('Calculated guidance snapshot is required'),
  body('verificationDisclaimer').trim().notEmpty().withMessage('Verification disclaimer is required'),
];

router.post('/calculate', calculateValidation, validateRequest, calculatePlan);
router.post('/history', saveValidation, validateRequest, saveCalculationHistory);
router.get('/history', listCalculationHistory);
router.delete('/history/:id', deleteCalculationHistory);

module.exports = router;
