const express = require('express');
const { body } = require('express-validator');
const validateRequest = require('../middleware/validateRequest');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const {
  getCropCatalog,
  generateAdvisory,
  saveAdvisory,
  listSavedAdvisories,
  deleteSavedAdvisory,
} = require('../controllers/recommendationController');

const router = express.Router();

router.get('/catalog', getCropCatalog);

router.use(authenticateToken, authorizeRoles('farmer'));

const generateValidation = [
  body('ph').isFloat({ min: 0, max: 14 }).withMessage('Soil pH must be between 0 and 14'),
  body('nitrogen').isFloat({ min: 0 }).withMessage('Nitrogen must be 0 or greater'),
  body('phosphorus').isFloat({ min: 0 }).withMessage('Phosphorus must be 0 or greater'),
  body('potassium').isFloat({ min: 0 }).withMessage('Potassium must be 0 or greater'),
  body('soilType')
    .isIn(['Alluvial', 'Black', 'Red', 'Laterite', 'Sandy', 'Loamy', 'Clay', 'Other'])
    .withMessage('Valid soil type is required'),
  body('irrigationType')
    .optional()
    .isIn(['Rainfed', 'Canal', 'Borewell', 'Drip', 'Sprinkler', 'Other']),
  body('season')
    .isIn(['Kharif', 'Rabi', 'Zaid', 'Perennial', 'All'])
    .withMessage('Valid season is required'),
  body('cropPreferences').optional().isArray(),
];

const saveValidation = [
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 150 }),
  body('inputs').isObject().withMessage('Inputs snapshot is required'),
  body('recommendedCrops').isArray().withMessage('Recommended crops array is required'),
  body('soilManagementSuggestions').isArray().withMessage('Soil management suggestions array is required'),
  body('advisoryDisclaimer').trim().notEmpty().withMessage('Advisory disclaimer is required'),
];

router.post('/generate', generateValidation, validateRequest, generateAdvisory);
router.post('/save', saveValidation, validateRequest, saveAdvisory);
router.get('/saved', listSavedAdvisories);
router.delete('/saved/:id', deleteSavedAdvisory);

module.exports = router;
