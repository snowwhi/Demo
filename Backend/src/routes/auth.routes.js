import { Router } from 'express';
import { employeeLogin, adminLogin, forceLogin, logout, heartbeat, forgotPassword, resetPassword } from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  loginValidators,
  forceLoginValidators,
  forgotPasswordValidators,
  resetPasswordValidators
} from '../middleware/validators.js';
import rateLimit from 'express-rate-limit';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts, please try again later' }
});

router.post('/employee/login', loginLimiter, loginValidators, validate, employeeLogin);
router.post('/admin/login', loginLimiter, loginValidators, validate, adminLogin);
router.post('/force-login', loginLimiter, forceLoginValidators, validate, forceLogin);
router.post('/logout', requireAuth, logout);
router.post('/heartbeat', requireAuth, heartbeat);
router.post('/forgot-password', forgotPasswordValidators, validate, forgotPassword);
router.post('/reset-password', resetPasswordValidators, validate, resetPassword);

export default router;
