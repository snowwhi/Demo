export const transformActivityLog = (row) => {
  if (!row) return null;
  return {
    id: String(row.id),
    sessionId: String(row.session_id),
    employeeId: String(row.employee_id),
    eventType: row.event_type,
    startTime: row.start_time,
    endTime: row.end_time || null,
    durationMinutes: row.duration_minutes ?? null
  };
};
