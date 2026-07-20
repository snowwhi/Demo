import pool from '../config/db.js';

export const logActivity = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const { sessionId, eventType } = req.body;
    if (!sessionId || !eventType || !['active', 'idle'].includes(eventType)) {
      return res.status(400).json({ success: false, message: 'Invalid session ID or eventType' });
    }

    const employeeId = req.user.employeeId;

    // Verify session belongs to employee
    const [sessions] = await connection.query('SELECT * FROM attendance_sessions WHERE id = ? AND employee_id = ?', [sessionId, employeeId]);
    if (sessions.length === 0) {
      return res.status(404).json({ success: false, message: 'Session not found or forbidden' });
    }

    // Close any currently open activity log for this session
    const [openLogs] = await connection.query(
      'SELECT id, event_type, start_time FROM activity_logs WHERE session_id = ? AND end_time IS NULL ORDER BY start_time DESC LIMIT 1',
      [sessionId]
    );

    if (openLogs.length > 0) {
      const log = openLogs[0];
      // Only transition if the event type actually changed (optional but safe)
      if (log.event_type !== eventType) {
        await connection.query(
          'UPDATE activity_logs SET end_time = NOW(), duration_minutes = TIMESTAMPDIFF(MINUTE, start_time, NOW()) WHERE id = ?',
          [log.id]
        );

        // Fetch duration to update attendance_sessions aggregate
        const [updatedLogs] = await connection.query('SELECT duration_minutes FROM activity_logs WHERE id = ?', [log.id]);
        const duration = updatedLogs[0].duration_minutes || 0;
        
        const columnToUpdate = log.event_type === 'active' ? 'active_minutes' : 'idle_minutes';
        await connection.query(
          `UPDATE attendance_sessions SET ${columnToUpdate} = ${columnToUpdate} + ? WHERE id = ?`,
          [duration, sessionId]
        );
      } else {
        // Same event type, just ignore or just let the client know it's fine
        // Not opening a new row if we are already in this state
        await connection.commit();
        return res.json({ success: true, message: 'Already in this state' });
      }
    }

    // Insert new open row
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
    
    // We expect requireAdmin middleware, but let's just query
    const [rows] = await pool.query('SELECT * FROM activity_logs WHERE session_id = ? ORDER BY start_time ASC', [sessionId]);
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
};
