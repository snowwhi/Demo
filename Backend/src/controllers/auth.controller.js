import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import pool from '../config/db.js';
import { transformEmployee } from '../utils/transformEmployee.js';
import { closeOpenSession, closeEmployeeSessions } from '../utils/sessionHelpers.js';
import nodemailer from 'nodemailer';
import crypto from 'crypto';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.example.com',
  port: Number(process.env.SMTP_PORT || 587),
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

const handleLogin = async (req, res, next, requiredRole, force = false) => {
  const connection = await pool.getConnection();
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password required' });
    }

    const [users] = await connection.query('SELECT * FROM employees WHERE email = ?', [email]);
    if (users.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const user = users[0];

    if (user.role !== requiredRole) {
      return res.status(403).json({ success: false, message: 'Invalid login role' });
    }

    if (user.status !== 'active') {
      return res.status(403).json({ success: false, message: 'Account is inactive' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const activeConflictMinutes = parseInt(process.env.SESSION_ACTIVE_CONFLICT_MINUTES || '2', 10);

    await connection.beginTransaction();

    if (force) {
      await closeEmployeeSessions(connection, user.id);
    } else if (user.current_session_token) {
      const [sessions] = await connection.query(
        'SELECT * FROM attendance_sessions WHERE employee_id = ? ORDER BY login_time DESC LIMIT 1',
        [user.id]
      );

      if (sessions.length > 0) {
        const lastSession = sessions[0];
        if (!lastSession.logout_time) {
          const lastSeen = new Date(lastSession.last_seen_at || lastSession.login_time);
          const diffMinutes = (Date.now() - lastSeen.getTime()) / 1000 / 60;

          if (diffMinutes <= activeConflictMinutes) {
            await connection.rollback();
            return res.status(409).json({
              success: false,
              conflict: true,
              message: 'Account is active on another device'
            });
          }

          await closeOpenSession(connection, lastSession.id, { useLastSeen: true });
          await connection.query('UPDATE employees SET current_session_token = NULL WHERE id = ?', [user.id]);
        }
      }
    }

    const sessionToken = uuidv4();
    await connection.query('UPDATE employees SET current_session_token = ? WHERE id = ?', [sessionToken, user.id]);

    const todayDate = new Date().toISOString().split('T')[0];
    const [sessionResult] = await connection.query(
      'INSERT INTO attendance_sessions (employee_id, login_time, last_seen_at, date) VALUES (?, NOW(), NOW(), ?)',
      [user.id, todayDate]
    );

    const sessionId = sessionResult.insertId;

    await connection.query(
      'INSERT INTO activity_logs (session_id, employee_id, event_type, start_time) VALUES (?, ?, ?, NOW())',
      [sessionId, user.id, 'active']
    );

    await connection.commit();

    const token = jwt.sign(
      { employeeId: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    res.json({
      success: true,
      data: {
        token,
        employee: transformEmployee(user),
        sessionId: String(sessionId)
      }
    });
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally {
    connection.release();
  }
};

export const employeeLogin = (req, res, next) => handleLogin(req, res, next, 'employee');
export const adminLogin = (req, res, next) => handleLogin(req, res, next, 'admin');

export const forceLogin = async (req, res, next) => {
  const { role } = req.body;
  if (!role || !['employee', 'admin'].includes(role)) {
    return res.status(400).json({ success: false, message: 'Role must be employee or admin' });
  }
  return handleLogin(req, res, next, role, true);
};

export const logout = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const userId = req.user.employeeId;

    const [sessions] = await connection.query(
      'SELECT id FROM attendance_sessions WHERE employee_id = ? AND logout_time IS NULL ORDER BY login_time DESC LIMIT 1',
      [userId]
    );

    if (sessions.length > 0) {
      await closeOpenSession(connection, sessions[0].id);
    }

    await connection.query('UPDATE employees SET current_session_token = NULL WHERE id = ?', [userId]);

    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  } finally {
    connection.release();
  }
};

export const heartbeat = async (req, res, next) => {
  try {
    const userId = req.user.employeeId;

    const [sessions] = await pool.query(
      'SELECT id FROM attendance_sessions WHERE employee_id = ? AND logout_time IS NULL ORDER BY login_time DESC LIMIT 1',
      [userId]
    );

    if (sessions.length === 0) {
      return res.status(404).json({ success: false, message: 'No active session found' });
    }

    await pool.query('UPDATE attendance_sessions SET last_seen_at = NOW() WHERE id = ?', [sessions[0].id]);

    res.json({ success: true, message: 'Heartbeat recorded' });
  } catch (err) {
    next(err);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, message: 'Email required' });

    const [users] = await pool.query('SELECT id FROM employees WHERE email = ?', [email]);
    if (users.length === 0) {
      return res.json({ success: true, message: 'If an account exists, a reset link has been sent.' });
    }

    const user = users[0];
    const resetToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 3600000);

    await pool.query(
      'INSERT INTO password_reset_tokens (employee_id, token, expires_at) VALUES (?, ?, ?)',
      [user.id, resetToken, expiresAt]
    );

    const resetLink = `${process.env.FRONTEND_ORIGIN}/reset-password?token=${resetToken}`;

    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER || '"Support" <support@example.com>',
        to: email,
        subject: 'Password Reset',
        text: `Click the following link to reset your password: ${resetLink}`
      });
    } catch (e) {
      console.error('Email failed to send, logging link:', resetLink);
    }

    res.json({ success: true, message: 'If an account exists, a reset link has been sent.' });
  } catch (err) {
    next(err);
  }
};

export const resetPassword = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) {
      return res.status(400).json({ success: false, message: 'Token and newPassword required' });
    }

    const [tokens] = await connection.query(
      'SELECT * FROM password_reset_tokens WHERE token = ? AND used = 0 AND expires_at > NOW()',
      [token]
    );

    if (tokens.length === 0) {
      return res.status(400).json({ success: false, message: 'Invalid or expired token' });
    }

    const resetRecord = tokens[0];
    const hashed = await bcrypt.hash(newPassword, 10);

    await connection.beginTransaction();
    await connection.query('UPDATE employees SET password_hash = ?, current_session_token = NULL WHERE id = ?', [hashed, resetRecord.employee_id]);
    await connection.query('UPDATE password_reset_tokens SET used = 1 WHERE id = ?', [resetRecord.id]);
    await closeEmployeeSessions(connection, resetRecord.employee_id);
    await connection.commit();

    res.json({ success: true, message: 'Password reset successful' });
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally {
    connection.release();
  }
};
