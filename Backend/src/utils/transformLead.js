export const transformLead = (row, sources = [], editHistory = []) => {
  if (!row) return null;
  return {
    id: String(row.id),
    employeeId: String(row.employee_id),
    clientName: row.client_name,
    country: row.country,
    countryCode: row.country_code,
    phone: row.phone,
    sources: sources, // passed in or aggregated
    sourceLink: row.source_link || '',
    screenshotUrl: row.screenshot_url || '',
    notes: row.notes || '',
    status: row.status,
    meetingDate: row.meeting_date || null,
    hotReviewedByAdmin: Boolean(row.hot_reviewed_by_admin),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    editHistory: editHistory // passed in or aggregated
  };
};
