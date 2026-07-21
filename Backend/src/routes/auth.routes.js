import express from 'express';
import { 
  login, 
  loginAdmin, 
  forceLogin, 
  logout, 
  refreshToken, 
  forgotPassword, 
  resetPassword 
} from '../controllers/auth.controller.js';
import { 
  loginValidators, 
  forceLoginValidators, 
  forgotPasswordValidators, 
  resetPasswordValidators 
} from '../middleware/validators.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// Public routes
router.post('/login', loginValidators, validate, login);
router.post('/login-admin', loginValidators, validate, loginAdmin);
router.post('/force-login', forceLoginValidators, validate, forceLogin);
router.post('/forgot-password', forgotPasswordValidators, validate, forgotPassword);
router.post('/reset-password', resetPasswordValidators, validate, resetPassword);

// Protected routes
router.post('/logout', requireAuth, logout);
router.post('/refresh-token', requireAuth, refreshToken);

export default router;