import pool from '../config/db.js';
import { validationResult } from 'express-validator';
import { transformLead } from '../utils/transformLead.js';

const ALLOWED_SOURCES = ['Facebook', 'WhatsApp', 'Instagram', 'LinkedIn', 'Website', 'Referral', 'Other'];
const LINK_REQUIRED_SOURCES = ['Facebook', 'Instagram', 'LinkedIn', 'Website'];

// Accepts sources as a real array (JSON body) or a JSON-string / comma
// list (multipart form-data always arrives as strings).
const parseSources = (input) => {
  if (!input) return [];
  if (Array.isArray(input)) return input.filter(Boolean);
  if (typeof input === 'string') {
    try {
      const parsed = JSON.parse(input);
      if (Array.isArray(parsed)) return parsed.filter(Boolean);
    } catch {
      // not JSON, fall through to comma-split
    }
    return [input.trim()].filter(Boolean);
  }
  return [];
};

// Fetches a lead's sources + edit history and returns the fully
// transformed Lead object. Shared by every endpoint that returns a lead.
const loadFullLead = async (connection, leadId) => {
  const [[leadRow]] = await connection.query('SELECT * FROM leads WHERE id = ?', [leadId]);
  if (!leadRow) return null;

  const [sourceRows] = await connection.query(
    'SELECT source, other_label FROM lead_sources WHERE lead_id = ?',
    [leadId]
  );
  const sources = sourceRows.map((s) =>
    s.source === 'Other' && s.other_label ? s.other_label : s.source
  );

  const [historyRows] = await connection.query(
    'SELECT field_changed, old_value, new_value, edited_by, edited_at FROM lead_edit_history WHERE lead_id = ? ORDER BY edited_at ASC',
    [leadId]
  );
  const editHistory = historyRows.map((h) => ({
    fieldChanged: h.field_changed,
    oldValue: h.old_value,
    newValue: h.new_value,
    editedBy: String(h.edited_by),
    editedAt: h.edited_at,
  }));

  return transformLead(leadRow, sources, editHistory);
};

// ------------------------------------------------------------
// POST /api/leads — employee creates a lead
// ------------------------------------------------------------
export const createLead = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.mapped() });
  }

  const connection = await pool.getConnection();
  try {
    const employeeId = req.user.employeeId;
    const { clientName, country, countryCode, phone, sourceLink, notes, meetingDate } = req.body;
    const sources = parseSources(req.body.sources);

    if (sources.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one lead source is required' });
    }
    const needsLink = sources.some((s) => LINK_REQUIRED_SOURCES.includes(s));
    if (needsLink && (!sourceLink || !sourceLink.trim())) {
      return res.status(400).json({ success: false, message: 'Source link is required for this source' });
    }

    const screenshotUrl = req.file ? `/uploads/${req.file.filename}` : null;

    // Non-blocking duplicate check
    const [dupes] = await connection.query(
      `SELECT l.id, l.created_at, e.name AS submitted_by
       FROM leads l JOIN employees e ON e.id = l.employee_id
       WHERE l.phone = ? ORDER BY l.created_at DESC LIMIT 1`,
      [phone.trim()]
    );

    await connection.beginTransaction();

    const [result] = await connection.query(
      `INSERT INTO leads
        (employee_id, client_name, country, country_code, phone, source_link, screenshot_url, notes, status, meeting_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', ?)`,
      [employeeId, clientName.trim(), country, countryCode, phone.trim(), sourceLink || null, screenshotUrl, notes || null, meetingDate ? new Date(meetingDate) : null]
    );
    const leadId = result.insertId;

    for (const src of sources) {
      const isKnown = ALLOWED_SOURCES.includes(src);
      await connection.query(
        'INSERT INTO lead_sources (lead_id, source, other_label) VALUES (?, ?, ?)',
        [leadId, isKnown ? src : 'Other', isKnown ? null : src]
      );
    }

    await connection.commit();

    const lead = await loadFullLead(connection, leadId);
    const response = { success: true, data: lead };
    if (dupes.length > 0) {
      response.duplicateWarning = {
        existingLeadId: String(dupes[0].id),
        submittedBy: dupes[0].submitted_by,
        submittedAt: new Date(dupes[0].created_at).toISOString(),
      };
    }
    res.status(201).json(response);
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally {
    connection.release();
  }
};

// ------------------------------------------------------------
// GET /api/leads/mine — employee's own leads, optional status filter
// ------------------------------------------------------------
export const getMyLeads = async (req, res, next) => {
  try {
    const employeeId = req.user.employeeId;
    const { status, page = 1, limit = 20 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const params = [employeeId];
    let where = 'WHERE employee_id = ?';
    if (status) {
      where += ' AND status = ?';
      params.push(status);
    }

    const [rows] = await pool.query(
      `SELECT id FROM leads ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, Number(limit), offset]
    );

    const leads = [];
    for (const row of rows) {
      leads.push(await loadFullLead(pool, row.id));
    }

    res.json({ success: true, data: leads });
  } catch (err) {
    next(err);
  }
};

// ------------------------------------------------------------
// GET /api/leads/:id — full detail / "story" timeline
// (employee: own leads only; admin: any lead — enforce via middleware/route)
// ------------------------------------------------------------
export const getLeadById = async (req, res, next) => {
  try {
    const lead = await loadFullLead(pool, req.params.id);
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found' });

    if (req.user.role === 'employee' && lead.employeeId !== String(req.user.employeeId)) {
      return res.status(403).json({ success: false, message: 'Not your lead' });
    }

    res.json({ success: true, data: lead });
  } catch (err) {
    next(err);
  }
};

// ------------------------------------------------------------
// PATCH /api/leads/:id
// Employee: own leads, same calendar day only. Admin: any lead, any time.
// ------------------------------------------------------------
export const updateLead = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const leadId = req.params.id;
    const [[existing]] = await connection.query('SELECT * FROM leads WHERE id = ?', [leadId]);
    if (!existing) return res.status(404).json({ success: false, message: 'Lead not found' });

    const isEmployee = req.user.role === 'employee';
    if (isEmployee) {
      if (existing.employee_id !== req.user.employeeId) {
        return res.status(403).json({ success: false, message: 'Not your lead' });
      }
      const [[dayCheck]] = await connection.query('SELECT DATE(created_at) = CURDATE() AS isToday FROM leads WHERE id = ?', [leadId]);
      if (!dayCheck.isToday) {
        return res.status(403).json({ success: false, message: 'Editing is locked after the day it was submitted — contact admin' });
      }
    }

    const editableFields = ['client_name', 'country', 'country_code', 'phone', 'source_link', 'notes', 'status'];
    const bodyMap = {
      clientName: 'client_name', country: 'country', countryCode: 'country_code',
      phone: 'phone', sourceLink: 'source_link', notes: 'notes', status: 'status',
    };

    await connection.beginTransaction();

    for (const [bodyKey, column] of Object.entries(bodyMap)) {
      if (req.body[bodyKey] === undefined) continue;
      const newValue = req.body[bodyKey];
      const oldValue = existing[column];
      if (String(oldValue ?? '') === String(newValue ?? '')) continue;

      await connection.query(`UPDATE leads SET ${column} = ? WHERE id = ?`, [newValue, leadId]);
      await connection.query(
        'INSERT INTO lead_edit_history (lead_id, edited_by, field_changed, old_value, new_value) VALUES (?, ?, ?, ?, ?)',
        [leadId, req.user.employeeId, bodyKey, oldValue == null ? null : String(oldValue), newValue == null ? null : String(newValue)]
      );
    }

    // When a lead is (re-)marked hot, reset the admin-review flag so the
    // notification badge reappears for the admin to review it again.
    if (req.body.status === 'hot' && existing.status !== 'hot') {
      await connection.query(
        'UPDATE leads SET hot_reviewed_by_admin = 0 WHERE id = ?',
        [leadId]
      );
    }

    await connection.commit();
    const lead = await loadFullLead(pool, leadId);
    res.json({ success: true, data: lead });
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally {
    connection.release();
  }
};

// ------------------------------------------------------------
// DELETE /api/leads/:id
// Employee: own leads, same calendar day only. Admin: any lead, any time.
// ------------------------------------------------------------
export const deleteLead = async (req, res, next) => {
  try {
    const leadId = req.params.id;
    const [[existing]] = await pool.query('SELECT * FROM leads WHERE id = ?', [leadId]);
    if (!existing) return res.status(404).json({ success: false, message: 'Lead not found' });

    if (req.user.role === 'employee') {
      if (existing.employee_id !== req.user.employeeId) {
        return res.status(403).json({ success: false, message: 'Not your lead' });
      }
      const [[dayCheck]] = await pool.query('SELECT DATE(created_at) = CURDATE() AS isToday FROM leads WHERE id = ?', [leadId]);
      if (!dayCheck.isToday) {
        return res.status(403).json({ success: false, message: 'Deleting is locked after the day it was submitted — contact admin' });
      }
    }

    await pool.query('DELETE FROM leads WHERE id = ?', [leadId]); // cascades to lead_sources / lead_edit_history
    res.json({ success: true, message: 'Lead deleted' });
  } catch (err) {
    next(err);
  }
};

// ------------------------------------------------------------
// PATCH /api/leads/:id/meeting — admin only
// ------------------------------------------------------------
export const scheduleMeeting = async (req, res, next) => {
  try {
    const { meetingDate } = req.body;
    if (!meetingDate) return res.status(400).json({ success: false, message: 'meetingDate is required' });

    await pool.query('UPDATE leads SET meeting_date = ? WHERE id = ?', [meetingDate, req.params.id]);
    const lead = await loadFullLead(pool, req.params.id);
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found' });

    res.json({ success: true, data: lead });
  } catch (err) {
    next(err);
  }
};

// ------------------------------------------------------------
// PATCH /api/leads/:id/review-hot — admin only
// ------------------------------------------------------------
export const reviewHotLead = async (req, res, next) => {
  try {
    await pool.query('UPDATE leads SET hot_reviewed_by_admin = 1 WHERE id = ?', [req.params.id]);
    const lead = await loadFullLead(pool, req.params.id);
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found' });

    res.json({ success: true, data: lead });
  } catch (err) {
    next(err);
  }
};

// ------------------------------------------------------------
// GET /api/leads/hot/unreviewed-count — admin only
// ------------------------------------------------------------
export const getUnreviewedHotCount = async (_req, res, next) => {
  try {
    const [[row]] = await pool.query(
      "SELECT COUNT(*) AS count FROM leads WHERE status = 'hot' AND hot_reviewed_by_admin = 0"
    );
    res.json({ success: true, data: { count: row.count } });
  } catch (err) {
    next(err);
  }
};

// ------------------------------------------------------------
// GET /api/leads/meetings/upcoming — admin only
// ------------------------------------------------------------
export const getUpcomingMeetings = async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id FROM leads
       WHERE meeting_date IS NOT NULL
         AND meeting_date BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 7 DAY)
       ORDER BY meeting_date ASC`
    );
    const leads = [];
    for (const row of rows) leads.push(await loadFullLead(pool, row.id));
    res.json({ success: true, data: leads });
  } catch (err) {
    next(err);
  }
};

// ------------------------------------------------------------
// GET /api/leads — admin only, all leads with combinable filters
// ------------------------------------------------------------
export const getAllLeads = async (req, res, next) => {
  try {
    const { status, employeeId, source, country, search, dateFrom, dateTo, page = 1, limit = 20 } = req.query;
    const where = [];
    const params = [];

    if (status) { where.push('l.status = ?'); params.push(status); }
    if (employeeId) { where.push('l.employee_id = ?'); params.push(employeeId); }
    if (country) { where.push('l.country = ?'); params.push(country); }
    if (search) { where.push('(l.client_name LIKE ? OR l.phone LIKE ?)'); params.push(`%${search}%`, `%${search}%`); }
    if (dateFrom) { where.push('l.created_at >= ?'); params.push(dateFrom); }
    if (dateTo) { where.push('l.created_at <= ?'); params.push(dateTo); }
    if (source) {
      where.push('l.id IN (SELECT lead_id FROM lead_sources WHERE source = ?)');
      params.push(source);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (Number(page) - 1) * Number(limit);

    const [rows] = await pool.query(
      `SELECT l.id FROM leads l ${whereClause} ORDER BY l.created_at DESC LIMIT ? OFFSET ?`,
      [...params, Number(limit), offset]
    );

    const leads = [];
    for (const row of rows) leads.push(await loadFullLead(pool, row.id));

    res.json({ success: true, data: leads });
  } catch (err) {
    next(err);
  }
};

// ------------------------------------------------------------
// GET /api/leads/export — admin only, CSV, same filters as getAllLeads
// ------------------------------------------------------------
export const exportLeads = async (req, res, next) => {
  try {
    const { status, employeeId, dateFrom, dateTo } = req.query;
    const where = [];
    const params = [];
    if (status) { where.push('l.status = ?'); params.push(status); }
    if (employeeId) { where.push('l.employee_id = ?'); params.push(employeeId); }
    if (dateFrom) { where.push('l.created_at >= ?'); params.push(dateFrom); }
    if (dateTo) { where.push('l.created_at <= ?'); params.push(dateTo); }
    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [rows] = await pool.query(
      `SELECT l.id, l.client_name, l.country, l.country_code, l.phone, l.status,
              l.source_link, l.notes, l.created_at, e.name AS submitted_by
       FROM leads l JOIN employees e ON e.id = l.employee_id
       ${whereClause} ORDER BY l.created_at DESC`,
      params
    );

    const header = 'ID,Client Name,Country,Phone,Status,Source Link,Notes,Submitted By,Created At\n';
    const csvRows = rows.map((r) => [
      r.id, r.client_name, r.country, `${r.country_code}${r.phone}`, r.status,
      r.source_link || '', (r.notes || '').replace(/,/g, ';'), r.submitted_by,
      new Date(r.created_at).toISOString(),
    ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','));

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="leads-export.csv"');
    res.send(header + csvRows.join('\n'));
  } catch (err) {
    next(err);
  }
};