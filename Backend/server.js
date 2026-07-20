import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import cron from 'node-cron';
import pool from './src/config/db.js';

// Load routes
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

const app = express();
const PORT = process.env.PORT || 4000;

// Security and utility middlewares
app.use(helmet({ crossOriginResourcePolicy: false })); // allow images to be loaded cross origin
app.use(cors({
  origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static route for uploads
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/leads', leadsRoutes);
app.use('/api/employees', employeesRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Error handler
app.use(errorHandler);

// Background cron job to auto-close stale sessions
cron.schedule('*/5 * * * *', async () => {
  try {
    const staleMinutes = parseInt(process.env.SESSION_HEARTBEAT_STALE_MINUTES || '10', 10);
    // Find all sessions where logout_time IS NULL and last_seen_at < NOW() - interval
    // Also clear employee's current_session_token for those sessions
    
    const [staleSessions] = await pool.query(
      `SELECT id, employee_id FROM attendance_sessions 
       WHERE logout_time IS NULL 
       AND last_seen_at < DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
      [staleMinutes]
    );

    if (staleSessions.length > 0) {
      for (const session of staleSessions) {
         // Auto-close session
         await pool.query('UPDATE attendance_sessions SET logout_time = last_seen_at WHERE id = ?', [session.id]);
         // Clear employee token
         await pool.query('UPDATE employees SET current_session_token = NULL WHERE id = ? AND current_session_token IS NOT NULL', [session.employee_id]);
         
         // Close open activity log if any
         await pool.query(
            'UPDATE activity_logs SET end_time = (SELECT last_seen_at FROM attendance_sessions WHERE id = ?), duration_minutes = TIMESTAMPDIFF(MINUTE, start_time, (SELECT last_seen_at FROM attendance_sessions WHERE id = ?)) WHERE session_id = ? AND end_time IS NULL',
            [session.id, session.id, session.id]
         );
      }
      console.log(`Auto-closed ${staleSessions.length} stale sessions.`);
    }
  } catch (err) {
    console.error('Error running stale session cleanup cron job', err);
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
