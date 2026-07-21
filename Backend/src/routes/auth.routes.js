import express from 'express';
import {
  login,
  loginAdmin,
  forceLogin,
  logout,
  heartbeat,
  refreshToken,
  forgotPassword,
  resetPassword,
} from '../controllers/auth.controller.js';
import {
  loginValidators,
  forgotPasswordValidators,
  resetPasswordValidators,
} from '../middleware/validators.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// ── Public routes ────────────────────────────────────────────────────────────

// Primary paths (matching frontend api.ts)
router.post('/employee/login', loginValidators, validate, login);
router.post('/admin/login',    loginValidators, validate, loginAdmin);

// Force-login — closes the existing session then creates a new one
router.post('/force-login', loginValidators, validate, forceLogin);

router.post('/forgot-password', forgotPasswordValidators, validate, forgotPassword);
router.post('/reset-password',  resetPasswordValidators,  validate, resetPassword);

// Legacy aliases (backward compatibility)
router.post('/login',       loginValidators, validate, login);
router.post('/login-admin', loginValidators, validate, loginAdmin);

// ── Protected routes ──────────────────────────────────────────────────────────

router.post('/logout',        requireAuth, logout);
router.post('/heartbeat',     requireAuth, heartbeat);
router.post('/refresh-token', requireAuth, refreshToken);

export default router;
