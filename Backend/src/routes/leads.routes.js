import { Router } from 'express';
import { upload } from '../middleware/upload.js';
import { requireAuth, requireAdmin, requireEmployee } from '../middleware/auth.js';
import { leadStatusQueryValidator, paginationValidators } from '../middleware/validators.js';
import { validate } from '../middleware/validate.js';
import {
  createLead, getMyLeads, getLead, updateLead, deleteLead,
  updateMeeting, reviewHot, getUnreviewedHotCount, getUpcomingMeetings,
  getAllLeads, exportLeads
} from '../controllers/leads.controller.js';

const router = Router();

router.get('/hot/unreviewed-count', requireAdmin, getUnreviewedHotCount);
router.get('/meetings/upcoming', requireAdmin, getUpcomingMeetings);
router.get('/export', requireAdmin, exportLeads);
router.get('/mine', requireEmployee, leadStatusQueryValidator, paginationValidators, validate, getMyLeads);
router.get('/', requireAdmin, leadStatusQueryValidator, paginationValidators, validate, getAllLeads);

router.post('/', requireEmployee, upload.single('screenshot'), createLead);

router.get('/:id', requireAuth, getLead);
router.patch('/:id', requireAuth, updateLead);
router.delete('/:id', requireAuth, deleteLead);

router.patch('/:id/meeting', requireAdmin, updateMeeting);
router.patch('/:id/review-hot', requireAdmin, reviewHot);

export default router;
