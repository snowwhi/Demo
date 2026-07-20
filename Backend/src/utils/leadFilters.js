export const buildLeadFilterQuery = (queryParams, { alias = 'l', includePagination = true } = {}) => {
  const { status, employeeId, source, country, search, dateFrom, dateTo, page = 1, limit = 50 } = queryParams;

  let sql = `SELECT DISTINCT ${alias}.id FROM leads ${alias}`;
  if (source) {
    sql += ` LEFT JOIN lead_sources ls ON ${alias}.id = ls.lead_id`;
  }

  const whereClauses = [];
  const params = [];

  if (status) {
    whereClauses.push(`${alias}.status = ?`);
    params.push(status);
  }
  if (employeeId) {
    const ids = Array.isArray(employeeId) ? employeeId : String(employeeId).split(',');
    whereClauses.push(`${alias}.employee_id IN (${ids.map(() => '?').join(',')})`);
    params.push(...ids);
  }
  if (source) {
    whereClauses.push('ls.source = ?');
    params.push(source);
  }
  if (country) {
    whereClauses.push(`${alias}.country = ?`);
    params.push(country);
  }
  if (search) {
    whereClauses.push(`(${alias}.client_name LIKE ? OR ${alias}.phone LIKE ?)`);
    params.push(`%${search}%`, `%${search}%`);
  }
  if (dateFrom) {
    whereClauses.push(`${alias}.created_at >= ?`);
    params.push(dateFrom);
  }
  if (dateTo) {
    whereClauses.push(`${alias}.created_at <= ?`);
    params.push(dateTo.includes(':') ? dateTo : `${dateTo} 23:59:59`);
  }

  if (whereClauses.length > 0) {
    sql += ` WHERE ${whereClauses.join(' AND ')}`;
  }

  sql += ` ORDER BY ${alias}.created_at DESC`;

  if (includePagination) {
    sql += ' LIMIT ? OFFSET ?';
    params.push(Number(limit), (Number(page) - 1) * Number(limit));
  }

  return { sql, params };
};
