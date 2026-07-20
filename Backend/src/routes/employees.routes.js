import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import {
  getEmployees, createEmployee, editEmployee,
  setEmployeeStatus, forceLogout, updateProfile
} from '../controllers/employees.controller.js';

const router = Router();

// Employee routes
router.patch('/me/profile', requireAuth, updateProfile); // any authenticated user

// Admin routes
router.get('/', requireAdmin, getEmployees);
router.post('/', requireAdmin, createEmployee);
router.patch('/:id', requireAdmin, editEmployee);
router.patch('/:id/status', requireAdmin, setEmployeeStatus);
router.post('/:id/force-logout', requireAdmin, forceLogout);

export default router;
