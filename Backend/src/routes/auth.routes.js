import { Router } from 'express';
import { employeeLogin, adminLogin, forceLogin, logout, heartbeat, forgotPassword, resetPassword } from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import rateLimit from 'express-rate-limit';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // limit each IP to 10 login requests per windowMs
  message: { success: false, message: 'Too many login attempts, please try again later' }
});

router.post('/employee/login', loginLimiter, employeeLogin);
router.post('/admin/login', loginLimiter, adminLogin);
router.post('/force-login', loginLimiter, forceLogin);
router.post('/logout', requireAuth, logout);
router.post('/heartbeat', requireAuth, heartbeat);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

export default router;
