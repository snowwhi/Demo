import pool from '../config/db.js';
import { transformSession } from '../utils/transformSession.js';

export const getEmployeeAttendance = async (req, res, next) => {
  try {
    const employeeId = req.params.employeeId;
    const { dateFrom, dateTo } = req.query;

    let query = 'SELECT * FROM attendance_sessions WHERE employee_id = ?';
    const params = [employeeId];

    if (dateFrom) {
      query += ' AND date >= ?';
      params.push(dateFrom);
    }
    if (dateTo) {
      query += ' AND date <= ?';
      params.push(dateTo);
    }

    query += ' ORDER BY login_time DESC';

    const [rows] = await pool.query(query, params);
    res.json({ success: true, data: rows.map(transformSession) });
  } catch (err) {
    next(err);
  }
};
