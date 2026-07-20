import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { getEmployeeAttendance } from '../controllers/attendance.controller.js';

const router = Router();

router.get('/:employeeId', requireAdmin, getEmployeeAttendance);

export default router;
