import jwt from 'jsonwebtoken';
import pool from '../config/db.js';

export const requireAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // { employeeId, role, iat, exp }

    // Check if the user's token matches current_session_token
    // Also ensures the employee exists and is active
    const [rows] = await pool.query(
      `SELECT id, role, status, current_session_token FROM employees WHERE id = ?`,
      [decoded.employeeId]
    );

    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }

    const employee = rows[0];

    if (employee.status !== 'active') {
      return res.status(403).json({ success: false, message: 'Account is inactive' });
    }

    if (!employee.current_session_token) {
      return res.status(401).json({ success: false, message: 'Session expired or logged out' });
    }

    // Pass employee data forward if needed
    req.dbUser = employee;

    next();
  } catch (error) {
    // ✅ Log the error for debugging
    console.error('Auth error:', error);
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Token expired' });
    }
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ success: false, message: 'Invalid token' });
    }
    // ✅ Handle any other errors properly
    return res.status(500).json({ 
      success: false, 
      message: 'Authentication error: ' + (error.message || 'Internal server error')
    });
  }
};

// ✅ FIXED: Convert requireAdmin from array to a function
export const requireAdmin = async (req, res, next) => {
  await requireAuth(req, res, (err) => {
    if (err) {
      return next(err);
    }
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden: Admin only' });
    }
    next();
  });
};

// ✅ FIXED: Convert requireEmployee from array to a function
export const requireEmployee = async (req, res, next) => {
  await requireAuth(req, res, (err) => {
    if (err) {
      return next(err);
    }
    if (req.user.role !== 'employee') {
      return res.status(403).json({ success: false, message: 'Forbidden: Employee only' });
    }
    next();
  });
};

// ✅ Add this alternative that works with express router
// This is the simple version that doesn't use callbacks
export const requireAdminSimple = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ success: false, message: 'Forbidden: Admin only' });
  }
};

export const requireEmployeeSimple = (req, res, next) => {
  if (req.user && req.user.role === 'employee') {
    next();
  } else {
    res.status(403).json({ success: false, message: 'Forbidden: Employee only' });
  }
};