import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import pool from '../config/db.js';

// ✅ Named exports
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const [rows] = await pool.query(
      'SELECT * FROM employees WHERE email = ?',
      [email]
    );
    
    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }
    
    const employee = rows[0];
    
    // Check password
    const validPassword = await bcrypt.compare(password, employee.password_hash);
    if (!validPassword) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }
    
    // Check if employee is active
    if (employee.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Account is inactive'
      });
    }
    
    // Generate token
    const token = jwt.sign(
      { employeeId: employee.id, role: employee.role },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );
    
    // Update session token
    await pool.query(
      'UPDATE employees SET current_session_token = ? WHERE id = ?',
      [token, employee.id]
    );
    
    // Create attendance session
    const [session] = await pool.query(
      'INSERT INTO attendance_sessions (employee_id, login_time, last_seen_at) VALUES (?, NOW(), NOW())',
      [employee.id]
    );
    
    res.json({
      success: true,
      data: {
        token,
        employee: {
          id: employee.id,
          name: employee.name,
          email: employee.email,
          role: employee.role,
          phone: employee.phone
        },
        sessionId: session.insertId
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed'
    });
  }
};

export const loginAdmin = async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const [rows] = await pool.query(
      'SELECT * FROM employees WHERE email = ? AND role = "admin"',
      [email]
    );
    
    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid admin credentials'
      });
    }
    
    const employee = rows[0];
    
    const validPassword = await bcrypt.compare(password, employee.password_hash);
    if (!validPassword) {
      return res.status(401).json({
        success: false,
        message: 'Invalid admin credentials'
      });
    }
    
    if (employee.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Account is inactive'
      });
    }
    
    const token = jwt.sign(
      { employeeId: employee.id, role: employee.role },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );
    
    await pool.query(
      'UPDATE employees SET current_session_token = ? WHERE id = ?',
      [token, employee.id]
    );
    
    const [session] = await pool.query(
      'INSERT INTO attendance_sessions (employee_id, login_time, last_seen_at) VALUES (?, NOW(), NOW())',
      [employee.id]
    );
    
    res.json({
      success: true,
      data: {
        token,
        employee: {
          id: employee.id,
          name: employee.name,
          email: employee.email,
          role: employee.role,
          phone: employee.phone
        },
        sessionId: session.insertId
      }
    });
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed'
    });
  }
};

export const forceLogin = async (req, res) => {
  try {
    const { email, password, role } = req.body;
    
    // Force logout any existing sessions
    await pool.query(
      'UPDATE employees SET current_session_token = NULL WHERE email = ?',
      [email]
    );
    
    // Then proceed with normal login
    if (role === 'admin') {
      return loginAdmin(req, res);
    } else {
      return login(req, res);
    }
  } catch (error) {
    console.error('Force login error:', error);
    res.status(500).json({
      success: false,
      message: 'Force login failed'
    });
  }
};

export const logout = async (req, res) => {
  try {
    const employeeId = req.user?.employeeId || req.dbUser?.id;
    
    if (employeeId) {
      await pool.query(
        'UPDATE employees SET current_session_token = NULL WHERE id = ?',
        [employeeId]
      );
      
      // Update attendance session
      await pool.query(
        'UPDATE attendance_sessions SET logout_time = NOW() WHERE employee_id = ? AND logout_time IS NULL',
        [employeeId]
      );
    }
    
    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Logout failed'
    });
  }
};

export const refreshToken = async (req, res) => {
  try {
    const employeeId = req.user?.employeeId;
    
    const [rows] = await pool.query(
      'SELECT * FROM employees WHERE id = ? AND status = "active"',
      [employeeId]
    );
    
    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'User not found or inactive'
      });
    }
    
    const employee = rows[0];
    
    const newToken = jwt.sign(
      { employeeId: employee.id, role: employee.role },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );
    
    await pool.query(
      'UPDATE employees SET current_session_token = ? WHERE id = ?',
      [newToken, employee.id]
    );
    
    res.json({
      success: true,
      data: { token: newToken }
    });
  } catch (error) {
    console.error('Refresh token error:', error);
    res.status(500).json({
      success: false,
      message: 'Token refresh failed'
    });
  }
};

export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    
    // Generate reset token (store in database)
    const resetToken = jwt.sign(
      { email },
      process.env.JWT_SECRET + 'reset',
      { expiresIn: '1h' }
    );
    
    // Store in database
    await pool.query(
      'UPDATE employees SET reset_token = ?, reset_token_expiry = DATE_ADD(NOW(), INTERVAL 1 HOUR) WHERE email = ?',
      [resetToken, email]
    );
    
    // In production, send email here
    res.json({
      success: true,
      message: 'Password reset link sent to your email'
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({
      success: false,
      message: 'Password reset failed'
    });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET + 'reset');
    const email = decoded.email;
    
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    
    await pool.query(
      'UPDATE employees SET password_hash = ?, reset_token = NULL, reset_token_expiry = NULL WHERE email = ? AND reset_token = ?',
      [hashedPassword, email, token]
    );
    
    res.json({
      success: true,
      message: 'Password reset successfully'
    });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({
      success: false,
      message: 'Password reset failed'
    });
  }
};

// Also export as default for backward compatibility
export default {
  login,
  loginAdmin,
  forceLogin,
  logout,
  refreshToken,
  forgotPassword,
  resetPassword
};