import express from 'express';
import { requireAuth, requireEmployee, requireAdmin } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { createLeadValidators } from '../middleware/validators.js';
import {
  createLead,
  getMyLeads,
  getAllLeads,
  getLeadById,
  updateLead,
  deleteLead,
  scheduleMeeting,
  reviewHotLead,
  getUnreviewedHotCount,
  getUpcomingMeetings,
  exportLeads,
} from '../controllers/leads.controller.js';

const router = express.Router();

// GET /api/leads/mine - Get current employee's leads
router.get('/mine', requireEmployee, getMyLeads);

// GET /api/leads  or  /api/leads/all - All leads (admin only)
// Frontend api.ts calls GET /leads, so both paths are registered.
router.get('/',    requireAdmin, getAllLeads);
router.get('/all', requireAdmin, getAllLeads);

// GET /api/leads/export - CSV export (admin only)
router.get('/export', requireAdmin, exportLeads);

// GET /api/leads/hot/unreviewed-count - notification badge count (admin only)
router.get('/hot/unreviewed-count', requireAdmin, getUnreviewedHotCount);

// GET /api/leads/meetings/upcoming - next 7 days of scheduled meetings (admin only)
router.get('/meetings/upcoming', requireAdmin, getUpcomingMeetings);

// POST /api/leads - Create new lead (employee only) WITH VALIDATION
router.post(
  '/',
  requireEmployee,
  upload.single('screenshot'),
  createLeadValidators,
  validate,
  createLead
);

// GET /api/leads/:id - Get single lead
router.get('/:id', requireAuth, getLeadById);

// PUT /api/leads/:id - Update lead (full replace semantics via HTTP spec)
router.put('/:id', requireAuth, updateLead);

// PATCH /api/leads/:id - Partial update lead (used by frontend api.ts)
router.patch('/:id', requireAuth, updateLead);

// DELETE /api/leads/:id - Delete lead
router.delete('/:id', requireAuth, deleteLead);

// PATCH /api/leads/:id/meeting - Schedule a meeting (admin only)
router.patch('/:id/meeting', requireAdmin, scheduleMeeting);

// PATCH /api/leads/:id/review-hot - Mark a hot lead reviewed (admin only)
router.patch('/:id/review-hot', requireAdmin, reviewHotLead);

export default router;