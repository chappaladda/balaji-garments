const db = require('../database/db');
const supabaseService = require('./supabaseService');

class EmployeeService {
  getAll({ search, department, status, salary_type }) {
    let sql = `
      SELECT 
        e.*,
        u.id AS user_id,
        u.username AS login_username,
        u.is_active AS user_active,
        COALESCE((SELECT SUM(amount) FROM salary_advances WHERE employee_id = e.id AND status = 'pending'), 0) AS pending_advances,
        COALESCE((SELECT SUM(amount) FROM salary_advances WHERE employee_id = e.id), 0) AS total_advances_taken
      FROM employees e
      LEFT JOIN users u ON u.employee_id = e.id
      WHERE 1=1
    `;
    const params = [];

    if (search) {
      sql += ' AND (e.full_name LIKE ? OR e.emp_code LIKE ? OR e.phone LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    if (department) {
      sql += ' AND e.department = ?';
      params.push(department);
    }

    if (status) {
      sql += ' AND e.status = ?';
      params.push(status);
    }

    if (salary_type) {
      sql += ' AND e.salary_type = ?';
      params.push(salary_type);
    }

    sql += ' ORDER BY e.id DESC';
    return db.queryAll(sql, params);
  }

  getById(id) {
    const employee = db.queryOne(`
      SELECT 
        e.*,
        u.id AS user_id,
        u.username AS login_username,
        u.is_active AS user_active,
        COALESCE((SELECT SUM(amount) FROM salary_advances WHERE employee_id = e.id AND status = 'pending'), 0) AS pending_advances,
        COALESCE((SELECT SUM(amount) FROM salary_advances WHERE employee_id = e.id), 0) AS total_advances_taken
      FROM employees e
      LEFT JOIN users u ON u.employee_id = e.id
      WHERE e.id = ?
    `, [id]);
    if (!employee) throw new Error('Employee not found.');
    return employee;
  }

  create(data) {
    // Generate unique emp_code if not supplied
    let empCode = data.emp_code;
    if (!empCode) {
      const last = db.queryOne('SELECT MAX(id) as maxId FROM employees');
      const nextId = (last && last.maxId ? last.maxId : 0) + 1;
      empCode = `BG-${100 + nextId}`;
    }

    // Check duplicate phone
    const existingPhone = db.queryOne('SELECT id FROM employees WHERE phone = ?', [data.phone]);
    if (existingPhone) {
      throw new Error(`An employee with phone ${data.phone} already exists.`);
    }

    const joiningDate = data.joining_date || new Date().toISOString().split('T')[0];

    const result = db.execute(`
      INSERT INTO employees (
        emp_code, full_name, phone, email, address, designation,
        department, joining_date, salary_type, basic_salary, daily_rate,
        shift_start, shift_end, status, avatar_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      empCode,
      data.full_name,
      data.phone,
      data.email || null,
      data.address || null,
      data.designation,
      data.department || 'Sales',
      joiningDate,
      data.salary_type || 'monthly',
      parseFloat(data.basic_salary || 0),
      parseFloat(data.daily_rate || 0),
      data.shift_start || '09:30',
      data.shift_end || '20:30',
      data.status || 'active',
      data.avatar_url || null
    ]);

    const newEmpId = result.lastInsertRowid;

    // Record optional initial Advance given by Admin during employee creation
    if (data.advance_amount && parseFloat(data.advance_amount) > 0) {
      db.execute(`
        INSERT INTO salary_advances (employee_id, amount, advance_date, reason, status)
        VALUES (?, ?, ?, ?, 'pending')
      `, [
        newEmpId,
        parseFloat(data.advance_amount),
        data.advance_date || joiningDate,
        data.advance_reason || 'Joining Advance / Initial Kharcha'
      ]);
    }

    // Auto-create User Login Account for Staff so Admin doesn't have to do it separately
    let loginUser = data.login_username ? data.login_username.trim().toLowerCase() : null;
    if (!loginUser && data.full_name) {
      const firstName = data.full_name.trim().split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
      if (firstName.length >= 3) {
        const dup = db.queryOne('SELECT id FROM users WHERE username = ?', [firstName]);
        loginUser = dup ? `${firstName}_${newEmpId}` : firstName;
      }
    }

    const loginPassword = data.login_password || 'staff123';

    if (loginUser) {
      const existingUser = db.queryOne('SELECT id FROM users WHERE username = ?', [loginUser]);
      if (!existingUser) {
        const bcrypt = require('bcryptjs');
        const salt = bcrypt.genSaltSync(10);
        const hash = bcrypt.hashSync(loginPassword, salt);
        const userRes = db.execute(`
          INSERT INTO users (username, password_hash, full_name, email, phone, role, employee_id, is_active)
          VALUES (?, ?, ?, ?, ?, 'staff', ?, 1)
        `, [loginUser, hash, data.full_name, data.email || null, data.phone, newEmpId]);

        // Cloud sync login user
        supabaseService.upsert('users', {
          id: userRes.lastInsertRowid,
          username: loginUser,
          password_hash: hash,
          full_name: data.full_name,
          email: data.email || null,
          phone: data.phone,
          role: 'staff',
          employee_id: newEmpId,
          is_active: 1
        }).catch(() => {});
      }
    }

    const createdEmp = this.getById(newEmpId);

    // Cloud-First: Live sync employee to Supabase Cloud
    supabaseService.upsert('employees', {
      id: createdEmp.id,
      emp_code: createdEmp.emp_code,
      full_name: createdEmp.full_name,
      phone: createdEmp.phone,
      email: createdEmp.email,
      address: createdEmp.address,
      designation: createdEmp.designation,
      department: createdEmp.department,
      joining_date: createdEmp.joining_date,
      salary_type: createdEmp.salary_type,
      basic_salary: createdEmp.basic_salary,
      daily_rate: createdEmp.daily_rate,
      shift_start: createdEmp.shift_start,
      shift_end: createdEmp.shift_end,
      status: createdEmp.status
    }).catch(() => {});

    return createdEmp;
  }

  update(id, data) {
    const existing = this.getById(id);

    // If phone changed, check duplicate
    if (data.phone && data.phone !== existing.phone) {
      const dup = db.queryOne('SELECT id FROM employees WHERE phone = ? AND id != ?', [data.phone, id]);
      if (dup) throw new Error(`Phone number ${data.phone} is already in use by another employee.`);
    }

    db.execute(`
      UPDATE employees SET
        full_name = ?,
        phone = ?,
        email = ?,
        address = ?,
        designation = ?,
        department = ?,
        joining_date = ?,
        salary_type = ?,
        basic_salary = ?,
        daily_rate = ?,
        shift_start = ?,
        shift_end = ?,
        status = ?,
        avatar_url = COALESCE(?, avatar_url),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      data.full_name !== undefined ? data.full_name : existing.full_name,
      data.phone !== undefined ? data.phone : existing.phone,
      data.email !== undefined ? data.email : existing.email,
      data.address !== undefined ? data.address : existing.address,
      data.designation !== undefined ? data.designation : existing.designation,
      data.department !== undefined ? data.department : existing.department,
      data.joining_date !== undefined ? data.joining_date : existing.joining_date,
      data.salary_type !== undefined ? data.salary_type : existing.salary_type,
      data.basic_salary !== undefined ? parseFloat(data.basic_salary) : existing.basic_salary,
      data.daily_rate !== undefined ? parseFloat(data.daily_rate) : existing.daily_rate,
      data.shift_start !== undefined ? data.shift_start : existing.shift_start,
      data.shift_end !== undefined ? data.shift_end : existing.shift_end,
      data.status !== undefined ? data.status : existing.status,
      data.avatar_url || null,
      id
    ]);

    // Record advance if given during update
    if (data.advance_amount && parseFloat(data.advance_amount) > 0) {
      db.execute(`
        INSERT INTO salary_advances (employee_id, amount, advance_date, reason, status)
        VALUES (?, ?, ?, ?, 'pending')
      `, [
        id,
        parseFloat(data.advance_amount),
        data.advance_date || new Date().toISOString().split('T')[0],
        data.advance_reason || 'Salary Advance / Emergency Kharcha'
      ]);
    }

    const updatedEmp = this.getById(id);

    // Cloud-First: Live sync employee update to Supabase Cloud
    supabaseService.upsert('employees', {
      id: updatedEmp.id,
      emp_code: updatedEmp.emp_code,
      full_name: updatedEmp.full_name,
      phone: updatedEmp.phone,
      email: updatedEmp.email,
      address: updatedEmp.address,
      designation: updatedEmp.designation,
      department: updatedEmp.department,
      joining_date: updatedEmp.joining_date,
      salary_type: updatedEmp.salary_type,
      basic_salary: updatedEmp.basic_salary,
      daily_rate: updatedEmp.daily_rate,
      shift_start: updatedEmp.shift_start,
      shift_end: updatedEmp.shift_end,
      status: updatedEmp.status
    }).catch(() => {});

    return updatedEmp;
  }

  toggleStatus(id) {
    const emp = this.getById(id);
    const newStatus = emp.status === 'active' ? 'inactive' : 'active';
    db.execute('UPDATE employees SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newStatus, id]);
    supabaseService.upsert('employees', { id: emp.id, status: newStatus }).catch(() => {});
    return { ...emp, status: newStatus };
  }

  delete(id) {
    this.getById(id);
    db.execute('DELETE FROM employees WHERE id = ?', [id]);
    supabaseService.delete('employees', `id=eq.${id}`).catch(() => {});
    return { success: true, message: 'Employee deleted successfully.' };
  }
}

module.exports = new EmployeeService();
