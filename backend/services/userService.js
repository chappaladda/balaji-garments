const bcrypt = require('bcryptjs');
const db = require('../database/db');
const supabaseService = require('./supabaseService');

class UserService {
  getAllUsers() {
    return db.queryAll(`
      SELECT 
        u.id,
        u.username,
        u.full_name,
        u.email,
        u.phone,
        u.role,
        u.employee_id,
        u.is_active,
        u.created_at,
        u.updated_at,
        e.emp_code,
        e.designation,
        e.department
      FROM users u
      LEFT JOIN employees e ON u.employee_id = e.id
      ORDER BY u.id ASC
    `);
  }

  getUserById(id) {
    const user = db.queryOne(`
      SELECT id, username, full_name, email, phone, role, employee_id, is_active, created_at, updated_at
      FROM users WHERE id = ?
    `, [id]);
    if (!user) throw new Error('User account not found.');
    return user;
  }

  createUser({ username, password, full_name, role, employee_id, email, phone }) {
    if (!username || !username.trim()) throw new Error('Username is required.');
    if (!password || password.length < 4) throw new Error('Password must be at least 4 characters.');

    const cleanUsername = username.trim().toLowerCase();

    // Check duplicate username
    const existing = db.queryOne('SELECT id FROM users WHERE username = ?', [cleanUsername]);
    if (existing) {
      throw new Error(`Username '${cleanUsername}' is already taken. Please choose another username.`);
    }

    // If employee_id provided, fetch employee details if full_name not given
    let empName = full_name;
    if (employee_id) {
      const emp = db.queryOne('SELECT * FROM employees WHERE id = ?', [employee_id]);
      if (emp && !empName) {
        empName = emp.full_name;
      }
    }

    if (!empName) {
      empName = cleanUsername;
    }

    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(password, salt);

    const result = db.execute(`
      INSERT INTO users (username, password_hash, full_name, email, phone, role, employee_id, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `, [
      cleanUsername,
      passwordHash,
      empName,
      email || null,
      phone || null,
      role || 'staff',
      employee_id ? parseInt(employee_id, 10) : null
    ]);

    const createdUser = this.getUserById(result.lastInsertRowid);

    // Cloud-First: Live sync user to Supabase Cloud
    supabaseService.upsert('users', {
      id: createdUser.id,
      username: cleanUsername,
      password_hash: passwordHash,
      full_name: empName,
      email: email || null,
      phone: phone || null,
      role: role || 'staff',
      employee_id: employee_id ? parseInt(employee_id, 10) : null,
      is_active: 1
    }).catch(() => {});

    return createdUser;
  }

  // Admin directly resets/updates user password
  updatePassword(userId, newPassword) {
    if (!newPassword || newPassword.length < 4) {
      throw new Error('New password must be at least 4 characters long.');
    }

    const user = this.getUserById(userId);
    const salt = bcrypt.genSaltSync(10);
    const newHash = bcrypt.hashSync(newPassword, salt);

    db.execute(`
      UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `, [newHash, userId]);

    // Cloud-First: Live update password in Supabase Cloud
    supabaseService.upsert('users', {
      id: userId,
      username: user.username,
      password_hash: newHash,
      full_name: user.full_name,
      role: user.role,
      employee_id: user.employee_id,
      is_active: user.is_active
    }).catch(() => {});

    return {
      success: true,
      message: `Password for user '${user.username}' (${user.full_name}) successfully updated.`
    };
  }

  toggleActive(userId) {
    const user = this.getUserById(userId);
    if (user.role === 'owner') {
      throw new Error('Cannot deactivate the primary Owner account.');
    }
    const newStatus = user.is_active === 1 ? 0 : 1;
    db.execute('UPDATE users SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newStatus, userId]);
    return {
      success: true,
      user_id: userId,
      is_active: newStatus === 1,
      message: `User '${user.username}' marked ${newStatus === 1 ? 'Active' : 'Deactivated'}.`
    };
  }

  deleteUser(userId) {
    const user = this.getUserById(userId);
    if (user.role === 'owner') {
      throw new Error('Cannot delete the primary Owner account.');
    }
    db.execute('DELETE FROM users WHERE id = ?', [userId]);
    return { success: true, message: `User account '${user.username}' deleted.` };
  }
}

module.exports = new UserService();
