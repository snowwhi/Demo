import { Router } from 'express';
import { upload } from '../middleware/upload.js';
import { requireAuth, requireAdmin, requireEmployee } from '../middleware/auth.js';
import {
  createLead, getMyLeads, getLead, updateLead, deleteLead,
  updateMeeting, reviewHot, getUnreviewedHotCount, getUpcomingMeetings,
  getAllLeads, exportLeads
} from '../controllers/leads.controller.js';

const router = Router();

// Admin special routes (must be before /:id)
router.get('/hot/unreviewed-count', requireAdmin, getUnreviewedHotCount);
router.get('/meetings/upcoming', requireAdmin, getUpcomingMeetings);
router.get('/all', requireAdmin, getAllLeads);
router.get('/export', requireAdmin, exportLeads);

// Employee routes
router.post('/', requireEmployee, upload.single('screenshot'), createLead);
router.get('/mine', requireEmployee, getMyLeads);

// Mixed routes (employee for own, admin for all)
router.get('/:id', requireAuth, getLead);
router.patch('/:id', requireAuth, updateLead);
router.delete('/:id', requireAuth, deleteLead);

// Admin specific lead actions
router.patch('/:id/meeting', requireAdmin, updateMeeting);
router.patch('/:id/review-hot', requireAdmin, reviewHot);

export default router;
