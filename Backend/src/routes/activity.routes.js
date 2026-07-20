import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { logActivity, getActivityTimeline } from '../controllers/activity.controller.js';

const router = Router();

router.post('/log', requireAuth, logActivity);
router.get('/:sessionId/timeline', requireAdmin, getActivityTimeline);

export default router;
