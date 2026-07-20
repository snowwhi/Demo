import pool from '../config/db.js';
import bcrypt from 'bcrypt';
import { transformEmployee } from '../utils/transformEmployee.js';

export const getEmployees = async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM employees ORDER BY created_at DESC');
    res.json({ success: true, data: rows.map(transformEmployee) });
  } catch (err) {
    next(err);
  }
};

export const createEmployee = async (req, res, next) => {
  try {
    const { name, email, phone, role, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password required' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const joinedAt = new Date().toISOString().split('T')[0];
    
    const [result] = await pool.query(
      'INSERT INTO employees (name, email, password_hash, phone, role, joined_at) VALUES (?, ?, ?, ?, ?, ?)',
      [name, email, hashed, phone || null, role || 'employee', joinedAt]
    );

    const [rows] = await pool.query('SELECT * FROM employees WHERE id = ?', [result.insertId]);
    res.json({ success: true, data: transformEmployee(rows[0]) });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ success: false, message: 'Email already exists' });
    }
    next(err);
  }
};

export const editEmployee = async (req, res, next) => {
  try {
    const employeeId = req.params.id;
    const { name, email, phone, role } = req.body;
    
    // Not updating password or status here, they have separate flows or fields
    const fields = [];
    const values = [];
    if (name) { fields.push('name = ?'); values.push(name); }
    if (email) { fields.push('email = ?'); values.push(email); }
    if (phone !== undefined) { fields.push('phone = ?'); values.push(phone || null); }
    if (role) { fields.push('role = ?'); values.push(role); }

    if (fields.length > 0) {
      await pool.query(`UPDATE employees SET ${fields.join(', ')} WHERE id = ?`, [...values, employeeId]);
    }

    const [rows] = await pool.query('SELECT * FROM employees WHERE id = ?', [employeeId]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Employee not found' });
    
    res.json({ success: true, data: transformEmployee(rows[0]) });
  } catch (err) {
    next(err);
  }
};

export const setEmployeeStatus = async (req, res, next) => {
  try {
    const employeeId = req.params.id;
    const { status } = req.body; // 'active' or 'inactive'
    
    if (!['active', 'inactive'].includes(status)) {
       return res.status(400).json({ success: false, message: 'Status must be active or inactive' });
    }

    await pool.query('UPDATE employees SET status = ? WHERE id = ?', [status, employeeId]);
    
    if (status === 'inactive') {
      // force logout
      await pool.query('UPDATE attendance_sessions SET logout_time = NOW() WHERE employee_id = ? AND logout_time IS NULL', [employeeId]);
      await pool.query('UPDATE employees SET current_session_token = NULL WHERE id = ?', [employeeId]);
    }

    const [rows] = await pool.query('SELECT * FROM employees WHERE id = ?', [employeeId]);
    res.json({ success: true, data: transformEmployee(rows[0]) });
  } catch (err) {
    next(err);
  }
};

export const forceLogout = async (req, res, next) => {
  try {
    const employeeId = req.params.id;
    await pool.query('UPDATE attendance_sessions SET logout_time = NOW() WHERE employee_id = ? AND logout_time IS NULL', [employeeId]);
    await pool.query('UPDATE employees SET current_session_token = NULL WHERE id = ?', [employeeId]);
    
    res.json({ success: true, message: 'Employee forced to log out' });
  } catch (err) {
    next(err);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const employeeId = req.user.employeeId;
    const { name, phone } = req.body;

    const fields = [];
    const values = [];
    if (name) { fields.push('name = ?'); values.push(name); }
    if (phone !== undefined) { fields.push('phone = ?'); values.push(phone || null); }

    if (fields.length > 0) {
      await pool.query(`UPDATE employees SET ${fields.join(', ')} WHERE id = ?`, [...values, employeeId]);
    }

    const [rows] = await pool.query('SELECT * FROM employees WHERE id = ?', [employeeId]);
    res.json({ success: true, data: transformEmployee(rows[0]) });
  } catch (err) {
    next(err);
  }
};
