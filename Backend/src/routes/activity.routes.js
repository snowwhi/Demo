import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { activityLogValidators, sessionIdParamValidator } from '../middleware/validators.js';
import { validate } from '../middleware/validate.js';
import { logActivity, getActivityTimeline } from '../controllers/activity.controller.js';

const router = Router();

router.post('/log', requireAuth, activityLogValidators, validate, logActivity);
router.get('/:sessionId/timeline', requireAdmin, sessionIdParamValidator, validate, getActivityTimeline);

export default router;
