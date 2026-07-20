import pool from '../config/db.js';
import { transformActivityLog } from '../utils/transformActivityLog.js';
import { closeOpenActivityLog } from '../utils/sessionHelpers.js';

export const logActivity = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const { sessionId, eventType } = req.body;
    if (!sessionId || !eventType || !['active', 'idle'].includes(eventType)) {
      return res.status(400).json({ success: false, message: 'Invalid session ID or eventType' });
    }

    const employeeId = req.user.employeeId;

    const [sessions] = await connection.query(
      'SELECT * FROM attendance_sessions WHERE id = ? AND employee_id = ? AND logout_time IS NULL',
      [sessionId, employeeId]
    );
    if (sessions.length === 0) {
      return res.status(404).json({ success: false, message: 'Session not found or forbidden' });
    }

    await connection.beginTransaction();

    const previousType = await closeOpenActivityLog(connection, sessionId);
    if (previousType === eventType) {
      await connection.commit();
      return res.json({ success: true, message: 'Already in this state' });
    }

    await connection.query(
      'INSERT INTO activity_logs (session_id, employee_id, event_type, start_time) VALUES (?, ?, ?, NOW())',
      [sessionId, employeeId, eventType]
    );

    await connection.commit();
    res.json({ success: true, message: 'Activity logged' });
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally {
    connection.release();
  }
};

export const getActivityTimeline = async (req, res, next) => {
  try {
    const sessionId = req.params.sessionId;
    const [rows] = await pool.query(
      'SELECT * FROM activity_logs WHERE session_id = ? ORDER BY start_time ASC',
      [sessionId]
    );
    res.json({ success: true, data: rows.map(transformActivityLog) });
  } catch (err) {
    next(err);
  }
};
