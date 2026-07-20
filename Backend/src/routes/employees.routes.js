import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { createEmployeeValidators } from '../middleware/validators.js';
import { validate } from '../middleware/validate.js';
import {
  getEmployees, createEmployee, editEmployee,
  setEmployeeStatus, forceLogout, updateProfile
} from '../controllers/employees.controller.js';

const router = Router();

router.patch('/me/profile', requireAuth, updateProfile);

router.get('/', requireAdmin, getEmployees);
router.post('/', requireAdmin, createEmployeeValidators, validate, createEmployee);
router.patch('/:id', requireAdmin, editEmployee);
router.patch('/:id/status', requireAdmin, setEmployeeStatus);
router.post('/:id/force-logout', requireAdmin, forceLogout);

export default router;
