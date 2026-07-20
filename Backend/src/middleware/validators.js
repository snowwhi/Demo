import { body, query, param } from 'express-validator';
import { LEAD_STATUSES } from '../utils/constants.js';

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

export const createEmployeeValidators = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  body('role').optional().isIn(['employee', 'admin']),
  body('phone').optional().isString()
];

export const activityLogValidators = [
  body('sessionId').notEmpty().withMessage('sessionId is required'),
  body('eventType').isIn(['active', 'idle']).withMessage('eventType must be active or idle')
];

export const leadStatusQueryValidator = [
  query('status').optional().isIn(LEAD_STATUSES).withMessage('Invalid status filter')
];

export const paginationValidators = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 200 }).toInt()
];

export const employeeIdParamValidator = [
  param('employeeId').isInt({ min: 1 }).withMessage('Invalid employee ID')
];

export const sessionIdParamValidator = [
  param('sessionId').isInt({ min: 1 }).withMessage('Invalid session ID')
];
