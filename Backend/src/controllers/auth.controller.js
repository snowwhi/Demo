import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import nodemailer from 'nodemailer';
import pool from '../config/db.js';
import { closeEmployeeSessions } from '../utils/sessionHelpers.js';

// ─── Shared helpers ───────────────────────────────────────────────────────────

const buildEmployeePayload = (e) => ({
  id: String(e.id),
  name: e.name,
  email: e.email,
  role: e.role,
  phone: e.phone || '',
});

/** Sign a JWT, persist it as the employee's current_session_token, return it. */
const issueToken = async (connection, employeeId, role) => {
  const token = jwt.sign(
    { employeeId, role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
  await connection.query(
    'UPDATE employees SET current_session_token = ? WHERE id = ?',
    [token, employeeId]
  );
  return token;
};

/** Open a new attendance session row. Returns the new session's insertId. */
const openSession = async (connection, employeeId) => {
  const [result] = await connection.query(
    `INSERT INTO attendance_sessions (employee_id, login_time, last_seen_at, date)
     VALUES (?, NOW(), NOW(), CURDATE())`,
    [employeeId]
  );
  return result.insertId;
};

// ─── login (employee) ─────────────────────────────────────────────────────────
export const login = async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const { email, password } = req.body;

    const [rows] = await connection.query(
      'SELECT * FROM employees WHERE email = ?',
      [email]
    );
    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    const employee = rows[0];

    const valid = await bcrypt.compare(password, employee.password_hash);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    if (employee.status !== 'active') {
      return res.status(403).json({ success: false, message: 'Account is inactive' });
    }

    // Reject if a session is already active — caller must use force-login to override
    if (employee.current_session_token) {
      return res.status(409).json({
        success: false,
        message: 'Another session is already active. Use force login to override.',
        code: 'SESSION_CONFLICT',
      });
    }

    await connection.beginTransaction();
    const token = await issueToken(connection, employee.id, employee.role);
    const sessionId = await openSession(connection, employee.id);
    await connection.commit();

    res.json({
      success: true,
      data: { token, employee: buildEmployeePayload(employee), sessionId },
    });
  } catch (err) {
    await connection.rollback();
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Login failed' });
  } finally {
    connection.release();
  }
};

// ─── loginAdmin ───────────────────────────────────────────────────────────────
export const loginAdmin = async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const { email, password } = req.body;

    const [rows] = await connection.query(
      'SELECT * FROM employees WHERE email = ? AND role = "admin"',
      [email]
    );
    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid admin credentials' });
    }
    const employee = rows[0];

    const valid = await bcrypt.compare(password, employee.password_hash);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Invalid admin credentials' });
    }
    if (employee.status !== 'active') {
      return res.status(403).json({ success: false, message: 'Account is inactive' });
    }

    if (employee.current_session_token) {
      return res.status(409).json({
        success: false,
        message: 'Another session is already active. Use force login to override.',
        code: 'SESSION_CONFLICT',
      });
    }

    await connection.beginTransaction();
    const token = await issueToken(connection, employee.id, employee.role);
    const sessionId = await openSession(connection, employee.id);
    await connection.commit();

    res.json({
      success: true,
      data: { token, employee: buildEmployeePayload(employee), sessionId },
    });
  } catch (err) {
    await connection.rollback();
    console.error('Admin login error:', err);
    res.status(500).json({ success: false, message: 'Login failed' });
  } finally {
    connection.release();
  }
};

// ─── forceLogin ───────────────────────────────────────────────────────────────
// Closes any existing open sessions before creating a new one.
export const forceLogin = async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const { email, password } = req.body;

    const [rows] = await connection.query(
      'SELECT * FROM employees WHERE email = ?',
      [email]
    );
    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    const employee = rows[0];

    const valid = await bcrypt.compare(password, employee.password_hash);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    if (employee.status !== 'active') {
      return res.status(403).json({ success: false, message: 'Account is inactive' });
    }

    await connection.beginTransaction();
    // Cleanly close all existing open sessions (closes activity logs + attendance rows)
    await closeEmployeeSessions(connection, employee.id);
    const token = await issueToken(connection, employee.id, employee.role);
    const sessionId = await openSession(connection, employee.id);
    await connection.commit();

    res.json({
      success: true,
      data: { token, employee: buildEmployeePayload(employee), sessionId },
    });
  } catch (err) {
    await connection.rollback();
    console.error('Force login error:', err);
    res.status(500).json({ success: false, message: 'Force login failed' });
  } finally {
    connection.release();
  }
};

// ─── logout ───────────────────────────────────────────────────────────────────
export const logout = async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const employeeId = req.user?.employeeId;
    if (employeeId) {
      await connection.beginTransaction();
      await closeEmployeeSessions(connection, employeeId);
      await connection.commit();
    }
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    await connection.rollback();
    console.error('Logout error:', err);
    res.status(500).json({ success: false, message: 'Logout failed' });
  } finally {
    connection.release();
  }
};

// ─── heartbeat ────────────────────────────────────────────────────────────────
// Called periodically by the frontend idle-timer to keep the session alive.
export const heartbeat = async (req, res) => {
  try {
    const employeeId = req.user?.employeeId;
    await pool.query(
      `UPDATE attendance_sessions
       SET last_seen_at = NOW()
       WHERE employee_id = ? AND logout_time IS NULL
       ORDER BY login_time DESC
       LIMIT 1`,
      [employeeId]
    );
    res.json({ success: true, message: 'OK' });
  } catch (err) {
    console.error('Heartbeat error:', err);
    res.status(500).json({ success: false, message: 'Heartbeat failed' });
  }
};

// ─── refreshToken ─────────────────────────────────────────────────────────────
export const refreshToken = async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const employeeId = req.user?.employeeId;

    const [rows] = await connection.query(
      'SELECT * FROM employees WHERE id = ? AND status = "active"',
      [employeeId]
    );
    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: 'User not found or inactive' });
    }
    const employee = rows[0];

    const newToken = await issueToken(connection, employee.id, employee.role);
    res.json({ success: true, data: { token: newToken } });
  } catch (err) {
    console.error('Refresh token error:', err);
    res.status(500).json({ success: false, message: 'Token refresh failed' });
  } finally {
    connection.release();
  }
};

// ─── forgotPassword ───────────────────────────────────────────────────────────
export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    const [rows] = await pool.query(
      'SELECT id, name FROM employees WHERE email = ?',
      [email]
    );

    // Always respond with success to prevent email enumeration
    if (rows.length === 0) {
      return res.json({ success: true, message: 'If that email exists, a reset link has been sent' });
    }
    const employee = rows[0];

    const resetToken = jwt.sign(
      { employeeId: employee.id },
      process.env.JWT_SECRET + 'reset',
      { expiresIn: '1h' }
    );

    const expiresAt = new Date(Date.now() + 60 * 60 * 1000)
      .toISOString()
      .slice(0, 19)
      .replace('T', ' ');

    // Replace any previous unused tokens for this employee
    await pool.query(
      'DELETE FROM password_reset_tokens WHERE employee_id = ? AND used = 0',
      [employee.id]
    );
    await pool.query(
      'INSERT INTO password_reset_tokens (employee_id, token, expires_at) VALUES (?, ?, ?)',
      [employee.id, resetToken, expiresAt]
    );

    const resetUrl = `${process.env.FRONTEND_ORIGIN || 'http://localhost:5173'}/reset-password?token=${resetToken}`;

    // Try to send email; non-fatal if SMTP is not configured
    await sendResetEmail(email, employee.name, resetUrl).catch((err) => {
      console.error('[forgotPassword] Email send failed:', err.message);
      if (process.env.NODE_ENV !== 'production') {
        console.log('[DEV] Password reset URL:', resetUrl);
      }
    });

    res.json({ success: true, message: 'If that email exists, a reset link has been sent' });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ success: false, message: 'Password reset failed' });
  }
};

// ─── resetPassword ────────────────────────────────────────────────────────────
export const resetPassword = async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const { token, newPassword } = req.body;

    // 1. Verify JWT signature
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET + 'reset');
    } catch {
      return res.status(400).json({ success: false, message: 'Invalid or expired reset token' });
    }

    // 2. Verify token exists in DB, is unused, and not expired
    const [tokenRows] = await pool.query(
      'SELECT id, employee_id FROM password_reset_tokens WHERE token = ? AND used = 0 AND expires_at > NOW()',
      [token]
    );
    if (tokenRows.length === 0) {
      return res.status(400).json({ success: false, message: 'Invalid or expired reset token' });
    }

    const { id: tokenId, employee_id: employeeId } = tokenRows[0];

    // 3. Extra safety: JWT payload must match DB record
    if (Number(decoded.employeeId) !== Number(employeeId)) {
      return res.status(400).json({ success: false, message: 'Invalid reset token' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await connection.beginTransaction();
    await connection.query('UPDATE employees SET password_hash = ? WHERE id = ?', [hashedPassword, employeeId]);
    await connection.query('UPDATE password_reset_tokens SET used = 1 WHERE id = ?', [tokenId]);
    // Invalidate all active sessions — force re-login with the new password
    await closeEmployeeSessions(connection, employeeId);
    await connection.commit();

    res.json({ success: true, message: 'Password reset successfully. Please log in with your new password.' });
  } catch (err) {
    await connection.rollback();
    console.error('Reset password error:', err);
    res.status(500).json({ success: false, message: 'Password reset failed' });
  } finally {
    connection.release();
  }
};

// ─── Email helper ─────────────────────────────────────────────────────────────
async function sendResetEmail(to, name, resetUrl) {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error('SMTP not configured');
  }
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transporter.sendMail({
    from: process.env.SMTP_FROM || `"Support" <${process.env.SMTP_USER}>`,
    to,
    subject: 'Password Reset Request',
    html: `
      <p>Hi ${name},</p>
      <p>Click the link below to reset your password. This link expires in 1 hour.</p>
      <p><a href="${resetUrl}" style="display:inline-block;padding:10px 20px;background:#4f46e5;color:#fff;text-decoration:none;border-radius:6px;">Reset Password</a></p>
      <p>If you didn't request this, you can safely ignore this email.</p>
    `,
  });
}

export default {
  login, loginAdmin, forceLogin, logout, heartbeat, refreshToken, forgotPassword, resetPassword,
};
