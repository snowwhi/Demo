export const transformSession = (row) => {
  if (!row) return null;
  return {
    id: String(row.id),
    employeeId: String(row.employee_id),
    loginTime: row.login_time,
    logoutTime: row.logout_time || null,
    lastSeenAt: row.last_seen_at || null,
    date: row.date,
    activeMinutes: row.active_minutes || 0,
    idleMinutes: row.idle_minutes || 0
  };
};
