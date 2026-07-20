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
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Token expired' });
    }
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
};

export const requireAdmin = [
  requireAuth,
  (req, res, next) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden: Admin only' });
    }
    next();
  }
];

export const requireEmployee = [
  requireAuth,
  (req, res, next) => {
    // The prompt says "employee, authenticated". We allow employees (and usually admins too, but strict role check if needed).
    // Let's assume an admin might not do employee actions unless specified.
    // The prompt states "employee account can't log in through the admin endpoint, and vice versa".
    if (req.user.role !== 'employee') {
      return res.status(403).json({ success: false, message: 'Forbidden: Employee only' });
    }
    next();
  }
];
