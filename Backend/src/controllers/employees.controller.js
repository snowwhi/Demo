import pool from '../config/db.js';
import bcrypt from 'bcrypt';
import { transformEmployee } from '../utils/transformEmployee.js';
import { closeEmployeeSessions } from '../utils/sessionHelpers.js';

// GET /api/employees — admin only
export const getEmployees = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM employees ORDER BY created_at DESC'
    );
    // Wrap in { employees: [...] } so frontend employeesSlice can access res.employees
    res.json({ success: true, data: { employees: rows.map(transformEmployee) } });
  } catch (err) {
    next(err);
  }
};

// POST /api/employees — admin creates a new employee
export const createEmployee = async (req, res, next) => {
  try {
    const { name, email, phone, role, password } = req.body;

    if (!password || password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const joinedAt = new Date().toISOString().split('T')[0];

    const [result] = await pool.query(
      'INSERT INTO employees (name, email, password_hash, phone, role, joined_at) VALUES (?, ?, ?, ?, ?, ?)',
      [name.trim(), email.trim().toLowerCase(), hashed, phone?.trim() || null, role || 'employee', joinedAt]
    );

    const [rows] = await pool.query('SELECT * FROM employees WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, data: transformEmployee(rows[0]) });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ success: false, message: 'Email already exists' });
    }
    next(err);
  }
};

// PATCH /api/employees/:id — admin edits employee details
export const editEmployee = async (req, res, next) => {
  try {
    const employeeId = req.params.id;

    // Verify employee exists before attempting update
    const [check] = await pool.query('SELECT id FROM employees WHERE id = ?', [employeeId]);
    if (check.length === 0) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    const { name, email, phone, role } = req.body;
    const fields = [];
    const values = [];

    if (name  !== undefined) { fields.push('name = ?');  values.push(name.trim()); }
    if (email !== undefined) { fields.push('email = ?'); values.push(email.trim().toLowerCase()); }
    if (phone !== undefined) { fields.push('phone = ?'); values.push(phone?.trim() || null); }
    if (role  !== undefined) { fields.push('role = ?');  values.push(role); }

    if (fields.length > 0) {
      await pool.query(
        `UPDATE employees SET ${fields.join(', ')} WHERE id = ?`,
        [...values, employeeId]
      );
    }

    const [rows] = await pool.query('SELECT * FROM employees WHERE id = ?', [employeeId]);
    res.json({ success: true, data: transformEmployee(rows[0]) });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ success: false, message: 'Email already exists' });
    }
    next(err);
  }
};

// PATCH /api/employees/:id/status — activate or deactivate an employee
export const setEmployeeStatus = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const employeeId = req.params.id;
    const { status } = req.body;

    if (!['active', 'inactive'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be active or inactive' });
    }

    // Verify employee exists before attempting update
    const [check] = await connection.query('SELECT id FROM employees WHERE id = ?', [employeeId]);
    if (check.length === 0) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    await connection.beginTransaction();
    await connection.query('UPDATE employees SET status = ? WHERE id = ?', [status, employeeId]);

    // When deactivating, cleanly close all open sessions
    if (status === 'inactive') {
      await closeEmployeeSessions(connection, employeeId);
    }

    await connection.commit();

    const [rows] = await pool.query('SELECT * FROM employees WHERE id = ?', [employeeId]);
    res.json({ success: true, data: transformEmployee(rows[0]) });
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally {
    connection.release();
  }
};

// POST /api/employees/:id/force-logout — admin forces an employee off
export const forceLogout = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const employeeId = req.params.id;

    const [check] = await connection.query('SELECT id FROM employees WHERE id = ?', [employeeId]);
    if (check.length === 0) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    await connection.beginTransaction();
    await closeEmployeeSessions(connection, employeeId);
    await connection.commit();

    res.json({ success: true, message: 'Employee forced to log out' });
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally {
    connection.release();
  }
};

// PATCH /api/employees/me/profile — employee updates their own name/phone
export const updateProfile = async (req, res, next) => {
  try {
    const employeeId = req.user.employeeId;
    const { name, phone } = req.body;

    const fields = [];
    const values = [];
    if (name  !== undefined) { fields.push('name = ?');  values.push(name.trim()); }
    if (phone !== undefined) { fields.push('phone = ?'); values.push(phone?.trim() || null); }

    if (fields.length === 0) {
      return res.status(400).json({ success: false, message: 'No profile fields provided' });
    }

    await pool.query(
      `UPDATE employees SET ${fields.join(', ')} WHERE id = ?`,
      [...values, employeeId]
    );

    const [rows] = await pool.query('SELECT * FROM employees WHERE id = ?', [employeeId]);
    res.json({ success: true, data: transformEmployee(rows[0]) });
  } catch (err) {
    next(err);
  }
};
