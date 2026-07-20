# Lead & Attendance Management — Backend API

Node.js + Express + MySQL backend for lead management and attendance tracking.

## Setup

1. **Database** — import the schema:

```bash
mysql -u root -p < schema.sql
```

2. **Environment** — copy and edit env vars:

```bash
cp .env.example .env
```

3. **Install & run**:

```bash
npm install
npm run dev
```

The API listens on `http://localhost:4000` by default.

## Tech stack

- Express 5, MySQL (`mysql2` pool, parameterized queries only)
- JWT auth + bcrypt passwords
- Multer uploads (`/uploads`, images only, 5MB max)
- `libphonenumber-js` phone validation
- `express-validator`, `express-rate-limit`, `helmet`, `cors`
- `node-cron` stale session sweeper
- `@fast-csv/format` streaming CSV export

## API overview

| Area | Base path |
|------|-----------|
| Auth | `/api/auth` |
| Leads | `/api/leads` |
| Employees | `/api/employees` |
| Attendance | `/api/attendance` |
| Activity | `/api/activity` |
| Dashboard | `/api/dashboard` |

All successful responses: `{ success: true, data: ... }`  
Errors: `{ success: false, message: string, errors?: object }`

DB columns are returned as **camelCase** JSON matching the frontend TypeScript types.

## Seed admin (optional)

After running `schema.sql`, insert an admin manually:

```sql
INSERT INTO employees (name, email, password_hash, role, joined_at)
VALUES ('Admin', 'admin@example.com', '$2b$10$...', 'admin', CURDATE());
```

Generate a bcrypt hash with: `node -e "import('bcrypt').then(b=>b.hash('yourpassword',10).then(console.log))"`
