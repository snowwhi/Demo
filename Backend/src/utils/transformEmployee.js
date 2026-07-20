export const transformEmployee = (row) => {
  if (!row) return null;
  return {
    id: String(row.id),
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    role: row.role,
    status: row.status,
    joinedAt: row.joined_at ? row.joined_at.split('T')[0] : ''
  };
};
