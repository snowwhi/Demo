import { body, query, param } from 'express-validator';

// Define LEAD_STATUSES if not imported from constants
const LEAD_STATUSES = ['new', 'contacted', 'qualified', 'proposal', 'negotiation', 'closed', 'rejected'];

// ===== AUTH VALIDATORS =====
export const loginValidators = [
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required')
];

export const forceLoginValidators = [
  ...loginValidators,
  body('role').isIn(['employee', 'admin']).withMessage('Role must be employee or admin')
];

export const forgotPasswordValidators = [
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail()
];

export const resetPasswordValidators = [
  body('token').notEmpty().withMessage('Token is required'),
  body('newPassword').isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
];

// ===== EMPLOYEE VALIDATORS =====
export const createEmployeeValidators = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  body('role').optional().isIn(['employee', 'admin']),
  body('phone').optional().isString()
];

// ===== ACTIVITY VALIDATORS =====
export const activityLogValidators = [
  body('sessionId').notEmpty().withMessage('sessionId is required'),
  body('eventType').isIn(['active', 'idle']).withMessage('eventType must be active or idle')
];

// ===== LEAD VALIDATORS =====
export const leadStatusQueryValidator = [
  query('status').optional().isIn(LEAD_STATUSES).withMessage('Invalid status filter')
];

// ✅ ADD THIS — Validators for creating a lead
export const createLeadValidators = [
  body('leadName')
    .trim()
    .notEmpty()
    .withMessage('Lead name is required')
    .isLength({ max: 255 })
    .withMessage('Lead name cannot exceed 255 characters'),
  
  body('phone')
    .trim()
    .notEmpty()
    .withMessage('Phone number is required')
    .isLength({ max: 20 })
    .withMessage('Phone number cannot exceed 20 characters'),
  
  body('status')
    .optional()
    .isIn(LEAD_STATUSES)
    .withMessage(`Status must be one of: ${LEAD_STATUSES.join(', ')}`),
  
  body('source')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Source cannot exceed 100 characters'),
  
  // sources is handled via form-data with multiple values
  // We don't validate it here since it's optional and can be an array
];

// ===== PAGINATION VALIDATORS =====
export const paginationValidators = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 200 }).toInt()
];

// ===== PARAM VALIDATORS =====
export const employeeIdParamValidator = [
  param('employeeId').isInt({ min: 1 }).withMessage('Invalid employee ID')
];

export const sessionIdParamValidator = [
  param('sessionId').isInt({ min: 1 }).withMessage('Invalid session ID')
];

export const leadIdParamValidator = [
  param('id').isInt({ min: 1 }).withMessage('Invalid lead ID')
];