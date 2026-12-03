const express = require('express');
const { body } = require('express-validator');
const validateRequest = require('../middleware/validateRequest');
const { askChatbot } = require('../controllers/chatbotController');

const router = express.Router();

router.post(
  '/ask',
  [
    body('message').trim().notEmpty().withMessage('Message is required').isLength({ max: 500 }),
    body('language').optional().isIn(['en', 'kn', 'hi']),
  ],
  validateRequest,
  askChatbot
);

module.exports = router;
