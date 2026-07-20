import { format } from '@fast-csv/format';
import pool from '../config/db.js';
import { transformLead } from '../utils/transformLead.js';
import { validatePhone, parseSourcesInput } from '../utils/phoneValidation.js';
import { isValidCountryName } from '../utils/countries.js';
import { ALLOWED_SOURCES, SOURCES_REQUIRING_LINK, LEAD_STATUSES } from '../utils/constants.js';
import { buildLeadFilterQuery } from '../utils/leadFilters.js';

const validateLeadSources = (sources) => {
  if (!Array.isArray(sources) || sources.length === 0) {
    return { valid: false, message: 'At least one source is required' };
  }
  const invalid = sources.filter((s) => !ALLOWED_SOURCES.includes(s));
  if (invalid.length > 0) {
    return { valid: false, message: `Invalid source values: ${invalid.join(', ')}` };
  }
  if (sources.some((s) => SOURCES_REQUIRING_LINK.includes(s))) {
    return { requiresLink: true };
  }
  return { valid: true };
};

const getLeadDetails = async (id) => {
  const [leads] = await pool.query('SELECT * FROM leads WHERE id = ?', [id]);
  if (leads.length === 0) return null;

  const [sourcesRows] = await pool.query('SELECT source FROM lead_sources WHERE lead_id = ?', [id]);
  const sources = sourcesRows.map((s) => s.source);

  const [historyRows] = await pool.query(
    'SELECT * FROM lead_edit_history WHERE lead_id = ? ORDER BY edited_at DESC',
    [id]
  );
  const editHistory = historyRows.map((h) => ({
    fieldChanged: h.field_changed,
    oldValue: h.old_value ?? '',
    newValue: h.new_value ?? '',
    editedBy: String(h.edited_by),
    editedAt: h.edited_at
  }));

  return transformLead(leads[0], sources, editHistory);
};

export const createLead = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const { clientName, country, countryCode, phone, sourceLink, notes } = req.body;
    const sources = parseSourcesInput(req.body.sources);
    const employeeId = req.user.employeeId;
    const screenshotUrl = req.file ? `/uploads/${req.file.filename}` : null;

    if (!clientName || !clientName.trim()) {
      return res.status(400).json({ success: false, message: 'Client name is required' });
    }
    if (!isValidCountryName(country)) {
      return res.status(400).json({ success: false, message: 'Country must be a valid country name' });
    }
    const sourceValidation = validateLeadSources(sources);
    if (!sourceValidation.valid) {
      return res.status(400).json({ success: false, message: sourceValidation.message });
    }
    if (sourceValidation.requiresLink && (!sourceLink || !sourceLink.trim())) {
      return res.status(400).json({ success: false, message: 'Source link is required for the selected sources' });
    }

    const { isValid, phoneNumber } = validatePhone(phone, countryCode, country);
    if (!isValid) {
      return res.status(400).json({ success: false, message: 'Invalid phone number for the selected country' });
    }

    let duplicateWarning;
    const [existing] = await connection.query(
      'SELECT id, employee_id, created_at FROM leads WHERE phone = ? ORDER BY created_at ASC LIMIT 1',
      [phoneNumber]
    );
    if (existing.length > 0) {
      duplicateWarning = {
        existingLeadId: String(existing[0].id),
        submittedBy: String(existing[0].employee_id),
        submittedAt: existing[0].created_at
      };
    }

    await connection.beginTransaction();

    const [result] = await connection.query(
      `INSERT INTO leads (employee_id, client_name, country, country_code, phone, source_link, screenshot_url, notes, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [employeeId, clientName.trim(), country.trim(), countryCode, phoneNumber, sourceLink?.trim() || null, screenshotUrl, notes?.trim() || null, 'new']
    );
    const newLeadId = result.insertId;

    for (const source of sources) {
      await connection.query('INSERT INTO lead_sources (lead_id, source) VALUES (?, ?)', [newLeadId, source]);
    }

    await connection.commit();

    const response = {
      success: true,
      data: await getLeadDetails(newLeadId)
    };
    if (duplicateWarning) {
      response.duplicateWarning = duplicateWarning;
    }
    res.status(201).json(response);
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally {
    connection.release();
  }
};

export const getMyLeads = async (req, res, next) => {
  try {
    const employeeId = req.user.employeeId;
    const { status, page = 1, limit = 50 } = req.query;

    if (status && !LEAD_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status filter' });
    }

    let query = 'SELECT id FROM leads WHERE employee_id = ?';
    const params = [employeeId];

    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), (Number(page) - 1) * Number(limit));

    const [rows] = await pool.query(query, params);
    const leads = await Promise.all(rows.map((row) => getLeadDetails(row.id)));

    res.json({ success: true, data: leads });
  } catch (err) {
    next(err);
  }
};

export const getLead = async (req, res, next) => {
  try {
    const leadId = req.params.id;
    const lead = await getLeadDetails(leadId);
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found' });

    if (req.user.role === 'employee' && lead.employeeId !== String(req.user.employeeId)) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    res.json({ success: true, data: lead });
  } catch (err) {
    next(err);
  }
};

const isSameCalendarDay = (dateValue) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const createdStr = new Date(dateValue).toISOString().split('T')[0];
  return todayStr === createdStr;
};

export const updateLead = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const leadId = req.params.id;

    const [leads] = await connection.query('SELECT * FROM leads WHERE id = ?', [leadId]);
    if (leads.length === 0) return res.status(404).json({ success: false, message: 'Lead not found' });
    const currentLead = leads[0];

    if (req.user.role === 'employee') {
      if (currentLead.employee_id !== req.user.employeeId) {
        return res.status(403).json({ success: false, message: 'Forbidden' });
      }
      if (!isSameCalendarDay(currentLead.created_at)) {
        return res.status(403).json({ success: false, message: 'Cannot edit leads from previous days' });
      }
    }

    const updatableFields = ['client_name', 'country', 'country_code', 'phone', 'source_link', 'notes', 'status'];
    const changes = [];

    let phoneNum = currentLead.phone;
    if (req.body.phone !== undefined || req.body.countryCode !== undefined) {
      const countryForValidation = req.body.country ?? currentLead.country;
      const { isValid, phoneNumber } = validatePhone(
        req.body.phone ?? currentLead.phone,
        req.body.countryCode ?? currentLead.country_code,
        countryForValidation
      );
      if (!isValid) return res.status(400).json({ success: false, message: 'Invalid phone number' });
      phoneNum = phoneNumber;
    }

    if (req.body.country !== undefined && !isValidCountryName(req.body.country)) {
      return res.status(400).json({ success: false, message: 'Country must be a valid country name' });
    }

    if (req.body.status !== undefined && !LEAD_STATUSES.includes(req.body.status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value' });
    }

    const bodyMap = {
      client_name: req.body.clientName,
      country: req.body.country,
      country_code: req.body.countryCode,
      phone: phoneNum,
      source_link: req.body.sourceLink,
      notes: req.body.notes,
      status: req.body.status
    };

    for (const field of updatableFields) {
      let newValue = bodyMap[field];
      if (newValue === undefined) continue;

      if (typeof newValue === 'string') newValue = newValue.trim();
      const oldValue = currentLead[field];
      const normalizedOld = oldValue == null ? '' : String(oldValue);
      const normalizedNew = newValue == null ? '' : String(newValue);

      if (normalizedNew !== normalizedOld) {
        const camelField = field.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
        changes.push({
          field_changed: camelField,
          old_value: normalizedOld,
          new_value: normalizedNew,
          dbField: field,
          dbValue: newValue
        });
      }
    }

    let sourcesChanged = false;
    if (req.body.sources !== undefined) {
      const newSources = parseSourcesInput(req.body.sources);
      const sourceValidation = validateLeadSources(newSources);
      if (!sourceValidation.valid) {
        return res.status(400).json({ success: false, message: sourceValidation.message });
      }

      const [existingSources] = await connection.query('SELECT source FROM lead_sources WHERE lead_id = ? ORDER BY source', [leadId]);
      const oldSources = existingSources.map((s) => s.source).sort().join(',');
      const nextSources = [...newSources].sort().join(',');
      if (oldSources !== nextSources) {
        sourcesChanged = true;
        changes.push({
          field_changed: 'sources',
          old_value: oldSources,
          new_value: nextSources,
          dbField: null,
          dbValue: newSources
        });
      }

      const effectiveLink = req.body.sourceLink !== undefined ? req.body.sourceLink : currentLead.source_link;
      if (newSources.some((s) => SOURCES_REQUIRING_LINK.includes(s)) && (!effectiveLink || !String(effectiveLink).trim())) {
        return res.status(400).json({ success: false, message: 'Source link is required for the selected sources' });
      }
    }

    if (changes.length === 0) {
      return res.json({ success: true, data: await getLeadDetails(leadId) });
    }

    await connection.beginTransaction();

    const scalarChanges = changes.filter((c) => c.dbField);
    if (scalarChanges.length > 0) {
      const setClause = scalarChanges.map((c) => `${c.dbField} = ?`).join(', ');
      const setParams = scalarChanges.map((c) => c.dbValue);
      await connection.query(`UPDATE leads SET ${setClause} WHERE id = ?`, [...setParams, leadId]);
    }

    if (sourcesChanged) {
      const newSources = changes.find((c) => c.field_changed === 'sources').dbValue;
      await connection.query('DELETE FROM lead_sources WHERE lead_id = ?', [leadId]);
      for (const source of newSources) {
        await connection.query('INSERT INTO lead_sources (lead_id, source) VALUES (?, ?)', [leadId, source]);
      }
    }

    for (const change of changes) {
      await connection.query(
        'INSERT INTO lead_edit_history (lead_id, edited_by, field_changed, old_value, new_value) VALUES (?, ?, ?, ?, ?)',
        [leadId, req.user.employeeId, change.field_changed, change.old_value, change.new_value]
      );
    }

    await connection.commit();
    res.json({ success: true, data: await getLeadDetails(leadId) });
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally {
    connection.release();
  }
};

export const deleteLead = async (req, res, next) => {
  try {
    const leadId = req.params.id;
    const [leads] = await pool.query('SELECT employee_id, created_at FROM leads WHERE id = ?', [leadId]);
    if (leads.length === 0) return res.status(404).json({ success: false, message: 'Lead not found' });

    if (req.user.role === 'employee') {
      if (leads[0].employee_id !== req.user.employeeId) {
        return res.status(403).json({ success: false, message: 'Forbidden' });
      }
      if (!isSameCalendarDay(leads[0].created_at)) {
        return res.status(403).json({ success: false, message: 'Cannot delete leads from previous days' });
      }
    }

    await pool.query('DELETE FROM leads WHERE id = ?', [leadId]);
    res.json({ success: true, message: 'Lead deleted successfully' });
  } catch (err) {
    next(err);
  }
};

export const updateMeeting = async (req, res, next) => {
  try {
    const leadId = req.params.id;
    const { meetingDate } = req.body;

    const [leads] = await pool.query('SELECT id FROM leads WHERE id = ?', [leadId]);
    if (leads.length === 0) return res.status(404).json({ success: false, message: 'Lead not found' });

    await pool.query('UPDATE leads SET meeting_date = ? WHERE id = ?', [meetingDate || null, leadId]);
    res.json({ success: true, data: await getLeadDetails(leadId) });
  } catch (err) {
    next(err);
  }
};

export const reviewHot = async (req, res, next) => {
  try {
    const leadId = req.params.id;
    const [leads] = await pool.query('SELECT id FROM leads WHERE id = ?', [leadId]);
    if (leads.length === 0) return res.status(404).json({ success: false, message: 'Lead not found' });

    await pool.query('UPDATE leads SET hot_reviewed_by_admin = 1 WHERE id = ?', [leadId]);
    res.json({ success: true, data: await getLeadDetails(leadId) });
  } catch (err) {
    next(err);
  }
};

export const getUnreviewedHotCount = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT COUNT(*) as count FROM leads WHERE status = ? AND hot_reviewed_by_admin = 0',
      ['hot']
    );
    res.json({ success: true, data: { count: rows[0].count } });
  } catch (err) {
    next(err);
  }
};

export const getUpcomingMeetings = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id FROM leads
       WHERE meeting_date IS NOT NULL
         AND meeting_date BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 7 DAY)
       ORDER BY meeting_date ASC`
    );
    const leads = await Promise.all(rows.map((row) => getLeadDetails(row.id)));
    res.json({ success: true, data: leads });
  } catch (err) {
    next(err);
  }
};

export const getAllLeads = async (req, res, next) => {
  try {
    const { sql, params } = buildLeadFilterQuery(req.query, { includePagination: true });
    const [rows] = await pool.query(sql, params);
    const leads = await Promise.all(rows.map((row) => getLeadDetails(row.id)));
    res.json({ success: true, data: leads });
  } catch (err) {
    next(err);
  }
};

export const exportLeads = async (req, res, next) => {
  try {
    const { sql, params } = buildLeadFilterQuery(req.query, { includePagination: false });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="leads.csv"');

    const csvStream = format({ headers: true });
    csvStream.pipe(res);

    const [rows] = await pool.query(sql, params);

    for (const row of rows) {
      const lead = await getLeadDetails(row.id);
      csvStream.write({
        id: lead.id,
        employeeId: lead.employeeId,
        clientName: lead.clientName,
        country: lead.country,
        phone: lead.phone,
        sources: lead.sources.join('; '),
        status: lead.status,
        createdAt: lead.createdAt
      });
    }

    csvStream.end();
  } catch (err) {
    next(err);
  }
};
