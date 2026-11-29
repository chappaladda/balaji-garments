const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../database/db');
const config = require('../config');

// In-memory failed attempt tracking and 1-minute lockout engine
// Key: username.toLowerCase() -> { failedCount: number, lockUntil: number }
const loginLockouts = new Map();

class AuthService {
  async login(username, password, portal = null) {
    if (!username || !password) {
      const err = new Error('Username and password are required.');
      err.status = 400;
      throw err;
    }

    const key = username.trim().toLowerCase();
    const now = Date.now();
    const lockout = loginLockouts.get(key);

    // 1. Check if account is currently locked out (1-minute lock)
    if (lockout && lockout.lockUntil && lockout.lockUntil > now) {
      const secondsLeft = Math.ceil((lockout.lockUntil - now) / 1000);
      const err = new Error(`Account temporarily blocked for 1 minute due to 3 failed attempts. Please wait ${secondsLeft} second${secondsLeft > 1 ? 's' : ''}.`);
      err.status = 429;
      err.locked = true;
      err.secondsLeft = secondsLeft;
      throw err;
    }

    // If lock period has expired, clear the lockout
    if (lockout && lockout.lockUntil && lockout.lockUntil <= now) {
      loginLockouts.delete(key);
    }

    // 2. Fetch User from Database (Local SQLite with Supabase Cloud fallback)
    let user = db.queryOne('SELECT * FROM users WHERE username = ? AND is_active = 1', [username.trim()]);
    let isMatch = user ? bcrypt.compareSync(password, user.password_hash) : false;

    // If not found in local SQLite or password mismatch, check Supabase Cloud
    if ((!user || !isMatch) && config.SUPABASE_URL && config.SUPABASE_ANON_KEY) {
      try {
        const cleanUser = encodeURIComponent(username.trim());
        const cloudRes = await fetch(`${config.SUPABASE_URL}/rest/v1/users?username=eq.${cleanUser}&is_active=eq.1&limit=1`, {
          headers: {
            'apikey': config.SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${config.SUPABASE_ANON_KEY}`
          }
        });
        if (cloudRes.ok) {
          const cloudUsers = await cloudRes.json();
          if (cloudUsers && cloudUsers.length > 0) {
            const cloudUser = cloudUsers[0];
            const cloudMatch = bcrypt.compareSync(password, cloudUser.password_hash);
            if (cloudMatch) {
              user = cloudUser;
              isMatch = true;
              // Sync/cache into local SQLite
              try {
                db.execute(`
                  INSERT OR REPLACE INTO users (id, username, password_hash, full_name, email, phone, role, employee_id, is_active)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                `, [cloudUser.id, cloudUser.username, cloudUser.password_hash, cloudUser.full_name, cloudUser.email || null, cloudUser.phone || null, cloudUser.role, cloudUser.employee_id || null, cloudUser.is_active]);
              } catch (_) {}
            }
          }
        }
      } catch (cloudErr) {
        // Fall back cleanly if cloud is temporarily unreachable
      }
    }

    if (!user || !isMatch) {
      const current = loginLockouts.get(key) || { failedCount: 0, lockUntil: 0 };
      current.failedCount = (current.failedCount || 0) + 1;

      if (current.failedCount >= 3) {
        current.lockUntil = Date.now() + 60 * 1000; // 1 minute (60 seconds) lockout
        current.failedCount = 0;
        loginLockouts.set(key, current);

        const err = new Error('Account blocked for 1 minute due to 3 consecutive incorrect password attempts. Please wait 60 seconds before trying again.');
        err.status = 429;
        err.locked = true;
        err.secondsLeft = 60;
        throw err;
      } else {
        loginLockouts.set(key, current);
        const remaining = 3 - current.failedCount;
        const err = new Error(`Incorrect username or password. ${remaining} attempt${remaining > 1 ? 's' : ''} remaining before a 1-minute lockout.`);
        err.status = 401;
        err.attemptsRemaining = remaining;
        throw err;
      }
    }

    // 4. Admin Portal Restriction:
    // If request comes from the Admin Panel, reject staff/employee logins
    if (portal === 'admin' && user.role === 'staff') {
      const err = new Error('Access Denied: Admin Portal allows only Administrator accounts. Staff must sign in on staff.html.');
      err.status = 403;
      throw err;
    }

    // 5. Success! Clear lockout history
    loginLockouts.delete(key);

    const payload = {
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      role: user.role,
      employee_id: user.employee_id
    };

    const token = jwt.sign(payload, config.JWT_SECRET, {
      expiresIn: config.JWT_EXPIRES_IN
    });

    return {
      token,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        role: user.role,
        employee_id: user.employee_id,
        email: user.email,
        phone: user.phone
      }
    };
  }

  // Helper method for testing or manual unlock if needed
  clearLockout(username) {
    if (username) loginLockouts.delete(username.trim().toLowerCase());
  }

  async changePassword(userId, currentPassword, newPassword) {
    const user = db.queryOne('SELECT * FROM users WHERE id = ?', [userId]);
    if (!user) throw new Error('User not found.');

    const isMatch = bcrypt.compareSync(currentPassword, user.password_hash);
    if (!isMatch) throw new Error('Current password does not match.');

    const salt = bcrypt.genSaltSync(10);
    const newHash = bcrypt.hashSync(newPassword, salt);
    db.execute('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newHash, userId]);

    return { success: true };
  }
}

module.exports = new AuthService();
