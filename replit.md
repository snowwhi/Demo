# Lead & Attendance Management System

A full-stack application for managing sales leads and employee attendance.

## Project Structure

```
/
├── Backend/        Node.js + Express REST API (port 4000)
├── Frontend/       React + Vite + TanStack Router SPA (port 5173)
└── DataBase/       MySQL schema (Onestop.sql) and seed data
```

## Tech Stack

**Backend**
- Node.js (ESM), Express 5, MySQL (`mysql2` connection pool)
- JWT auth with per-session token stored in DB
- bcrypt passwords, Multer file uploads, express-validator
- Nodemailer for password reset emails

**Frontend**
- React 19, Vite 8, TanStack Router (file-based), TanStack Query
- Redux Toolkit for global state (auth, leads, employees, dashboard, activity)
- Tailwind CSS v4, Radix UI / shadcn components
- Sonner toasts, Recharts charts

## Running the App

The project requires a running MySQL database. The schema is at `DataBase/Onestop.sql`.

**Backend** (`Backend/`):
```bash
cp .env.example .env   # fill in DB credentials and secrets
npm install
npm run dev            # nodemon, port 4000
```

**Frontend** (`Frontend/`):
```bash
npm install
npm run dev            # Vite, port 5173
```

Set `VITE_API_URL=http://localhost:4000/api` in the frontend if not using the default.

## Key Environment Variables (Backend)

| Variable | Purpose |
|----------|---------|
| `DB_HOST / DB_USER / DB_PASSWORD / DB_NAME` | MySQL connection |
| `JWT_SECRET` | Signs auth tokens |
| `FRONTEND_ORIGIN` | CORS + password-reset email link base URL |
| `SMTP_HOST/PORT/USER/PASS/FROM` | Email for password reset (optional — logs URL to console if missing) |

## Features

- Employee & admin login with session conflict detection
- **Forgot / reset password** via email link (1-hour token, invalidates on use)
- Lead management: create, filter, status tracking (new/hot/converted)
- Attendance tracking with idle-timer detection
- Admin dashboard: charts, reports, employee activity
- Skeleton loading states throughout all data-heavy pages

## User Preferences

- Keep existing project structure (separate Backend / Frontend folders)
- Use the existing Redux Toolkit + TanStack Router patterns for new features
