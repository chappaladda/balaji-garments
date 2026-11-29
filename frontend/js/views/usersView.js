// Admin User Account & Password Management View
const usersView = {
  render() {
    return `
      <div class="content-panel">
        <div class="panel-header">
          <div>
            <h3 class="panel-title">${icons.create('key', 20)} User ID & Password Management</h3>
            <p style="font-size:12px;color:var(--text-muted);margin-top:2px;">
              Admin Control: Create employee logins and manage or reset system passwords
            </p>
          </div>
          <div class="panel-actions">
            <button class="btn btn-primary btn-sm" id="btn-create-user-modal">
              ${icons.create('plus', 14)} Create User ID
            </button>
            <button class="btn btn-secondary btn-sm" onclick="usersView.loadUsers()">
              ${icons.create('refresh', 14)} Refresh
            </button>
          </div>
        </div>

        <div style="padding:16px 20px;background:#f8fafc;border-bottom:1px solid var(--border-color);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
          <div style="font-size:13px;color:var(--navy-primary);font-weight:600;">
            System Accounts Overview
          </div>
          <span style="font-size:12px;color:var(--text-muted);">
            Staff members can only see their own attendance and salary when logging in with their User ID.
          </span>
        </div>

        <!-- Users Table -->
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>User ID / Username</th>
                <th>Full Name</th>
                <th>Linked Employee</th>
                <th>Access Role</th>
                <th>Status</th>
                <th>Created Date</th>
                <th>Admin Actions</th>
              </tr>
            </thead>
            <tbody id="users-table-body">
              <tr><td colspan="7" style="text-align:center;padding:24px;"><div class="spinner"></div></td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  usersList: [],

  async mount() {
    await this.loadUsers();

    document.getElementById('btn-create-user-modal').onclick = () => this.showCreateUserModal();
  },

  async loadUsers() {
    const tbody = document.getElementById('users-table-body');
    if (!tbody) return;

    try {
      const res = await api.get('/users');
      this.usersList = res.data;

      if (res.data.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-state">No users registered.</td></tr>`;
        return;
      }

      tbody.innerHTML = res.data.map(u => `
        <tr>
          <td><strong style="color:var(--navy-primary);font-size:14px;"><code style="color:var(--blue-primary);background:#eff6ff;padding:2px 6px;border-radius:4px;">${u.username}</code></strong></td>
          <td><strong>${u.full_name}</strong></td>
          <td>
            ${u.employee_id
              ? `<span style="color:var(--navy-primary);font-weight:600;">${u.emp_code} - ${u.designation || ''}</span>`
              : '<span style="color:var(--text-muted);font-size:11px;">Admin / System Account</span>'}
          </td>
          <td>
            <span class="badge ${u.role === 'owner' ? 'badge-present' : (u.role === 'manager' ? 'badge-half' : 'badge-late')}">
              ${u.role.toUpperCase()}
            </span>
          </td>
          <td>
            <span class="badge badge-${u.is_active ? 'active' : 'inactive'}">
              ${u.is_active ? 'Active' : 'Deactivated'}
            </span>
          </td>
          <td>${u.created_at ? u.created_at.substring(0, 10) : '-'}</td>
          <td>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-navy btn-sm" onclick="usersView.showResetPasswordModal(${u.id}, '${u.username}', '${u.full_name}')" title="Change Password">
                ${icons.create('key', 12)} Update Password
              </button>
              ${u.role !== 'owner' ? `
                <button class="btn btn-secondary btn-sm" onclick="usersView.toggleUserActive(${u.id})">
                  ${u.is_active ? `${icons.create('pause', 12)} Deactivate` : `${icons.create('play', 12)} Activate`}
                </button>
                <button class="btn btn-danger btn-sm" onclick="usersView.deleteUser(${u.id}, '${u.username}')" title="Delete User">
                  ${icons.create('trash', 12)}
                </button>
              ` : ''}
            </div>
          </td>
        </tr>
      `).join('');
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="7" style="color:var(--danger);padding:18px;">${err.message}</td></tr>`;
    }
  },

  async showCreateUserModal() {
    // Fetch employees list to link
    let empOptions = '<option value="">-- None (Standalone Account) --</option>';
    let activeEmployees = [];
    try {
      const res = await api.get('/employees', { status: 'active' });
      activeEmployees = res.data;
      empOptions += activeEmployees.map(e => `
        <option value="${e.id}" data-name="${e.full_name}" data-login="${e.login_username || ''}">
          ${e.emp_code} - ${e.full_name} (${e.designation}) ${e.login_username ? `[Has Login: ${e.login_username}]` : ''}
        </option>
      `).join('');
    } catch (e) {}

    const bodyHtml = `
      <form id="create-user-form">
        <div class="form-group">
          <label class="form-label">Link to Employee Profile (Optional)</label>
          <select id="usr-modal-empid" class="form-select">
            ${empOptions}
          </select>
          <span style="font-size:11px;color:var(--text-muted);">Select an employee to automatically fill their username and link their attendance profile.</span>
        </div>

        <div class="form-group">
          <label class="form-label">Username / User ID *</label>
          <input type="text" id="usr-modal-username" class="form-input" placeholder="e.g. rahul, pooja, amit" required autocomplete="off">
          <span style="font-size:11px;color:var(--text-muted);">This is what the employee will type to sign in.</span>
        </div>

        <div class="form-group">
          <label class="form-label">Assign Password *</label>
          <input type="password" id="usr-modal-password" class="form-input" placeholder="Enter secure password (min 4 characters)" required autocomplete="new-password">
        </div>

        <div class="form-group">
          <label class="form-label">Access Role *</label>
          <select id="usr-modal-role" class="form-select">
            <option value="staff" selected>Staff / Employee (Restricted to Personal Portal)</option>
            <option value="manager">Manager (Can manage staff and attendance)</option>
            <option value="owner">Owner / Admin (Full Access)</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Full Name</label>
          <input type="text" id="usr-modal-fullname" class="form-input" placeholder="e.g. Rahul Verma">
        </div>
      </form>
    `;

    ui.openModal(
      'Create New User Login Account',
      bodyHtml,
      `
        <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
        <button class="btn btn-navy" id="btn-save-new-user">Create User Account</button>
      `
    );

    // Auto-fill username & fullname when employee is chosen
    const empSelect = document.getElementById('usr-modal-empid');
    const userInp = document.getElementById('usr-modal-username');
    const nameInp = document.getElementById('usr-modal-fullname');

    if (empSelect) {
      empSelect.addEventListener('change', () => {
        const selectedOpt = empSelect.options[empSelect.selectedIndex];
        const empName = selectedOpt.getAttribute('data-name');
        const existingLogin = selectedOpt.getAttribute('data-login');
        if (empName) {
          nameInp.value = empName;
          if (existingLogin) {
            userInp.value = existingLogin;
          } else {
            userInp.value = empName.trim().split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
          }
        }
      });
    }

    document.getElementById('btn-save-new-user').onclick = async () => {
      const username = document.getElementById('usr-modal-username').value.trim();
      const password = document.getElementById('usr-modal-password').value;
      const employee_id = document.getElementById('usr-modal-empid').value;
      const role = document.getElementById('usr-modal-role').value;
      const full_name = document.getElementById('usr-modal-fullname').value.trim();

      if (!username || !password) {
        return ui.showToast('Username and password are required.', 'warning');
      }

      try {
        await api.post('/users', {
          username,
          password,
          employee_id: employee_id ? parseInt(employee_id, 10) : null,
          role,
          full_name
        });
        ui.showToast(`User ID '${username}' created successfully!`, 'success');
        ui.closeModal();
        this.loadUsers();
      } catch (err) {
        ui.showToast(err.message, 'error');
      }
    };
  },

  showResetPasswordModal(userId, username, fullName) {
    const bodyHtml = `
      <form id="reset-pwd-form">
        <div style="background:#f8fafc;border:1px solid var(--border-color);border-radius:8px;padding:12px;margin-bottom:14px;font-size:13px;">
          User: <strong style="color:var(--navy-primary);">${fullName}</strong> (Username: <code>${username}</code>)
        </div>

        <div class="form-group">
          <label class="form-label">New Password *</label>
          <input type="password" id="usr-modal-newpwd" class="form-input" placeholder="Enter new password (min 4 characters)" required autofocus autocomplete="new-password">
        </div>
        <div class="form-group">
          <label class="form-label">Confirm New Password *</label>
          <input type="password" id="usr-modal-confirmpwd" class="form-input" placeholder="Repeat new password" required autocomplete="new-password">
        </div>
      </form>
    `;

    ui.openModal(
      `Update Password for "${username}"`,
      bodyHtml,
      `
        <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
        <button class="btn btn-navy" id="btn-submit-pwd-change">Save New Password</button>
      `
    );

    document.getElementById('btn-submit-pwd-change').onclick = async () => {
      const new_password = document.getElementById('usr-modal-newpwd').value;
      const confirm_password = document.getElementById('usr-modal-confirmpwd').value;

      if (!new_password || new_password.length < 4) {
        return ui.showToast('Password must be at least 4 characters long.', 'warning');
      }

      if (new_password !== confirm_password) {
        return ui.showToast('Passwords do not match. Please re-enter.', 'warning');
      }

      try {
        const res = await api.post(`/users/${userId}/update-password`, { new_password });
        ui.showToast(res.message, 'success');
        ui.closeModal();
      } catch (err) {
        ui.showToast(err.message, 'error');
      }
    };
  },

  async toggleUserActive(userId) {
    try {
      const res = await api.patch(`/users/${userId}/toggle-active`);
      ui.showToast(res.message, 'info');
      this.loadUsers();
    } catch (err) {
      ui.showToast(err.message, 'error');
    }
  },

  deleteUser(userId, username) {
    ui.showConfirm(
      'Delete User Account',
      `Are you sure you want to delete user login <strong>${username}</strong>? This user will no longer be able to log in.`,
      async () => {
        try {
          await api.delete(`/users/${userId}`);
          ui.showToast(`User '${username}' deleted.`, 'info');
          this.loadUsers();
        } catch (err) {
          ui.showToast(err.message, 'error');
        }
      }
    );
  }
};
