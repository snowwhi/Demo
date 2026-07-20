export const closeOpenActivityLog = async (connection, sessionId) => {
  const [openLogs] = await connection.query(
    'SELECT id, event_type FROM activity_logs WHERE session_id = ? AND end_time IS NULL ORDER BY start_time DESC LIMIT 1',
    [sessionId]
  );

  if (openLogs.length === 0) return null;

  const log = openLogs[0];
  await connection.query(
    'UPDATE activity_logs SET end_time = NOW(), duration_minutes = TIMESTAMPDIFF(MINUTE, start_time, NOW()) WHERE id = ?',
    [log.id]
  );

  const [updatedLogs] = await connection.query('SELECT duration_minutes FROM activity_logs WHERE id = ?', [log.id]);
  const duration = updatedLogs[0].duration_minutes || 0;
  const columnToUpdate = log.event_type === 'active' ? 'active_minutes' : 'idle_minutes';

  await connection.query(
    `UPDATE attendance_sessions SET ${columnToUpdate} = ${columnToUpdate} + ? WHERE id = ?`,
    [duration, sessionId]
  );

  return log.event_type;
};

export const closeOpenSession = async (connection, sessionId, { useLastSeen = false } = {}) => {
  if (useLastSeen) {
    await connection.query(
      `UPDATE activity_logs al
       INNER JOIN attendance_sessions s ON s.id = al.session_id
       SET al.end_time = s.last_seen_at,
           al.duration_minutes = TIMESTAMPDIFF(MINUTE, al.start_time, s.last_seen_at)
       WHERE al.session_id = ? AND al.end_time IS NULL`,
      [sessionId]
    );

    const [logs] = await connection.query(
      `SELECT al.event_type, al.duration_minutes
       FROM activity_logs al
       WHERE al.session_id = ? AND al.end_time IS NOT NULL
       ORDER BY al.end_time DESC LIMIT 1`,
      [sessionId]
    );

    if (logs.length > 0 && logs[0].duration_minutes) {
      const column = logs[0].event_type === 'active' ? 'active_minutes' : 'idle_minutes';
      await connection.query(
        `UPDATE attendance_sessions SET ${column} = ${column} + ? WHERE id = ?`,
        [logs[0].duration_minutes, sessionId]
      );
    }

    await connection.query(
      'UPDATE attendance_sessions SET logout_time = last_seen_at WHERE id = ? AND logout_time IS NULL',
      [sessionId]
    );
    return;
  }

  await closeOpenActivityLog(connection, sessionId);
  await connection.query(
    'UPDATE attendance_sessions SET logout_time = NOW() WHERE id = ? AND logout_time IS NULL',
    [sessionId]
  );
};

export const closeEmployeeSessions = async (connection, employeeId) => {
  const [openSessions] = await connection.query(
    'SELECT id FROM attendance_sessions WHERE employee_id = ? AND logout_time IS NULL',
    [employeeId]
  );

  for (const session of openSessions) {
    await closeOpenSession(connection, session.id);
  }

  await connection.query('UPDATE employees SET current_session_token = NULL WHERE id = ?', [employeeId]);
};
