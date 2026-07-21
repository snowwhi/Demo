import { validationResult } from 'express-validator';

// ✅ Named export 'validate' (what your routes are importing)
export const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.mapped()
    });
  }
  next();
};

// Also export as default for backward compatibility
export default validate;