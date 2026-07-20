import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import {
  getStats, getLeadsByStatus, getLeadsByEmployee, getEmployeeSummary
} from '../controllers/dashboard.controller.js';

const router = Router();

router.get('/stats', requireAdmin, getStats);
router.get('/leads-by-status', requireAdmin, getLeadsByStatus);
router.get('/leads-by-employee', requireAdmin, getLeadsByEmployee);
router.get('/employee/:id/summary', requireAdmin, getEmployeeSummary);

export default router;
