const express = require('express');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const { getReportPreview, downloadReportPdf } = require('../controllers/reportController');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('farmer', 'lab', 'admin'));

router.get('/:id', getReportPreview);
router.get('/:id/pdf', downloadReportPdf);

module.exports = router;
