import pool from '../config/db.js';
import bcrypt from 'bcrypt';
import { transformEmployee } from '../utils/transformEmployee.js';
import { closeEmployeeSessions } from '../utils/sessionHelpers.js';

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

    const hashed = await bcrypt.hash(password, 10);
    const joinedAt = new Date().toISOString().split('T')[0];

    const [result] = await pool.query(
      'INSERT INTO employees (name, email, password_hash, phone, role, joined_at) VALUES (?, ?, ?, ?, ?, ?)',
      [name.trim(), email, hashed, phone?.trim() || null, role || 'employee', joinedAt]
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

export const editEmployee = async (req, res, next) => {
  try {
    const employeeId = req.params.id;
    const { name, email, phone, role } = req.body;

    const fields = [];
    const values = [];
    if (name !== undefined) { fields.push('name = ?'); values.push(name.trim()); }
    if (email !== undefined) { fields.push('email = ?'); values.push(email); }
    if (phone !== undefined) { fields.push('phone = ?'); values.push(phone?.trim() || null); }
    if (role !== undefined) { fields.push('role = ?'); values.push(role); }

    if (fields.length > 0) {
      await pool.query(`UPDATE employees SET ${fields.join(', ')} WHERE id = ?`, [...values, employeeId]);
    }

    const [rows] = await pool.query('SELECT * FROM employees WHERE id = ?', [employeeId]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Employee not found' });

    res.json({ success: true, data: transformEmployee(rows[0]) });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ success: false, message: 'Email already exists' });
    }
    next(err);
  }
};

export const setEmployeeStatus = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const employeeId = req.params.id;
    const { status } = req.body;

    if (!['active', 'inactive'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be active or inactive' });
    }

    await connection.beginTransaction();
    await connection.query('UPDATE employees SET status = ? WHERE id = ?', [status, employeeId]);

    if (status === 'inactive') {
      await closeEmployeeSessions(connection, employeeId);
    }

    await connection.commit();

    const [rows] = await pool.query('SELECT * FROM employees WHERE id = ?', [employeeId]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Employee not found' });

    res.json({ success: true, data: transformEmployee(rows[0]) });
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally {
    connection.release();
  }
};

export const forceLogout = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const employeeId = req.params.id;
    await closeEmployeeSessions(connection, employeeId);
    res.json({ success: true, message: 'Employee forced to log out' });
  } catch (err) {
    next(err);
  } finally {
    connection.release();
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const employeeId = req.user.employeeId;
    const { name, phone } = req.body;

    const fields = [];
    const values = [];
    if (name !== undefined) { fields.push('name = ?'); values.push(name.trim()); }
    if (phone !== undefined) { fields.push('phone = ?'); values.push(phone?.trim() || null); }

    if (fields.length === 0) {
      return res.status(400).json({ success: false, message: 'No profile fields provided' });
    }

    await pool.query(`UPDATE employees SET ${fields.join(', ')} WHERE id = ?`, [...values, employeeId]);

    const [rows] = await pool.query('SELECT * FROM employees WHERE id = ?', [employeeId]);
    res.json({ success: true, data: transformEmployee(rows[0]) });
  } catch (err) {
    next(err);
  }
};
