const { validationResult } = require('express-validator');

/**
 * Formats express-validator errors into the standard API error envelope.
 */
function validateRequest(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  return res.status(400).json({
    success: false,
    message: 'Validation failed. Please check the highlighted fields.',
    errors: result.array().map((err) => ({
      field: err.path,
      message: err.msg,
    })),
  });
}

module.exports = validateRequest;

