import pool from '../config/db.js';

const getDateFilter = (range, customFrom, customTo) => {
  const today = new Date().toISOString().split('T')[0];
  let dateFrom = today;
  let dateTo = `${today} 23:59:59`;

  if (range === 'week') {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    dateFrom = d.toISOString().split('T')[0];
  } else if (range === 'month') {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    dateFrom = d.toISOString().split('T')[0];
  } else if (customFrom || customTo) {
    dateFrom = customFrom || '1970-01-01';
    dateTo = customTo ? (customTo.includes(':') ? customTo : `${customTo} 23:59:59`) : `${today} 23:59:59`;
  }

  return { dateFrom, dateTo };
};

export const getStats = async (req, res, next) => {
  try {
    const { range, dateFrom: customFrom, dateTo: customTo } = req.query;
    const { dateFrom, dateTo } = getDateFilter(range, customFrom, customTo);

    const [[totalResult]] = await pool.query(
      'SELECT COUNT(*) as c FROM leads WHERE created_at >= ? AND created_at <= ?',
      [dateFrom, dateTo]
    );
    const [[hotResult]] = await pool.query(
      'SELECT COUNT(*) as c FROM leads WHERE status = ? AND created_at >= ? AND created_at <= ?',
      ['hot', dateFrom, dateTo]
    );
    const [[convertedResult]] = await pool.query(
      'SELECT COUNT(*) as c FROM leads WHERE status = ? AND created_at >= ? AND created_at <= ?',
      ['converted', dateFrom, dateTo]
    );

    const todayStr = new Date().toISOString().split('T')[0];
    const [[activeEmployeesResult]] = await pool.query(
      'SELECT COUNT(DISTINCT employee_id) as c FROM attendance_sessions WHERE date = ?',
      [todayStr]
    );

    res.json({
      success: true,
      data: {
        totalLeads: totalResult.c,
        hotLeads: hotResult.c,
        convertedLeads: convertedResult.c,
        activeEmployeesToday: activeEmployeesResult.c
      }
    });
  } catch (err) {
    next(err);
  }
};

export const getLeadsByStatus = async (req, res, next) => {
  try {
    const { range, dateFrom: customFrom, dateTo: customTo } = req.query;
    const { dateFrom, dateTo } = getDateFilter(range, customFrom, customTo);

    const [rows] = await pool.query(
      'SELECT status, COUNT(*) as count FROM leads WHERE created_at >= ? AND created_at <= ? GROUP BY status',
      [dateFrom, dateTo]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
};

export const getLeadsByEmployee = async (req, res, next) => {
  try {
    const { range, dateFrom: customFrom, dateTo: customTo } = req.query;
    const { dateFrom, dateTo } = getDateFilter(range, customFrom, customTo);

    const [rows] = await pool.query(
      `SELECT e.id as employeeId, e.name as employeeName, COUNT(l.id) as count
       FROM employees e
       LEFT JOIN leads l ON e.id = l.employee_id AND l.created_at >= ? AND l.created_at <= ?
       GROUP BY e.id, e.name
       ORDER BY count DESC`,
      [dateFrom, dateTo]
    );

    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
};

export const getEmployeeSummary = async (req, res, next) => {
  try {
    const employeeId = req.params.id;
    const { range, dateFrom: customFrom, dateTo: customTo } = req.query;
    const { dateFrom, dateTo } = getDateFilter(range, customFrom, customTo);
    const dateOnlyFrom = dateFrom.split(' ')[0];
    const dateOnlyTo = dateTo.split(' ')[0];

    const [[leadsResult]] = await pool.query(
      'SELECT COUNT(*) as c FROM leads WHERE employee_id = ? AND created_at >= ? AND created_at <= ?',
      [employeeId, dateFrom, dateTo]
    );
    const [[attendanceResult]] = await pool.query(
      `SELECT SUM(active_minutes) as active, SUM(idle_minutes) as idle
       FROM attendance_sessions
       WHERE employee_id = ? AND date >= ? AND date <= ?`,
      [employeeId, dateOnlyFrom, dateOnlyTo]
    );

    res.json({
      success: true,
      data: {
        totalLeads: leadsResult.c,
        activeMinutes: Number(attendanceResult.active || 0),
        idleMinutes: Number(attendanceResult.idle || 0)
      }
    });
  } catch (err) {
    next(err);
  }
};
