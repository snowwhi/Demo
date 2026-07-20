import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import cron from 'node-cron';
import pool from './src/config/db.js';
import { closeOpenSession } from './src/utils/sessionHelpers.js';

import authRoutes from './src/routes/auth.routes.js';
import leadsRoutes from './src/routes/leads.routes.js';
import employeesRoutes from './src/routes/employees.routes.js';
import attendanceRoutes from './src/routes/attendance.routes.js';
import activityRoutes from './src/routes/activity.routes.js';
import dashboardRoutes from './src/routes/dashboard.routes.js';
import { errorHandler } from './src/middleware/errorHandler.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const app = express();
const PORT = process.env.PORT || 4000;

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({
  origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  credentials: true
}));
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', express.static(uploadDir));

app.get('/api/health', (_req, res) => {
  res.json({ success: true, message: 'API is running' });
});

app.use('/api/auth', authRoutes);
app.use('/api/leads', leadsRoutes);
app.use('/api/employees', employeesRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use(errorHandler);

cron.schedule('*/5 * * * *', async () => {
  try {
    const staleMinutes = parseInt(process.env.SESSION_HEARTBEAT_STALE_MINUTES || '10', 10);

    const [staleSessions] = await pool.query(
      `SELECT id, employee_id, last_seen_at
       FROM attendance_sessions
       WHERE logout_time IS NULL
         AND last_seen_at IS NOT NULL
         AND last_seen_at < DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
      [staleMinutes]
    );

    for (const session of staleSessions) {
      await closeOpenSession(pool, session.id, { useLastSeen: true });
      await pool.query(
        'UPDATE employees SET current_session_token = NULL WHERE id = ?',
        [session.employee_id]
      );
    }

    if (staleSessions.length > 0) {
      console.log(`Auto-closed ${staleSessions.length} stale session(s).`);
    }
  } catch (err) {
    console.error('Error running stale session cleanup cron job', err);
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
