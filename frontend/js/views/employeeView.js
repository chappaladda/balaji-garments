const employeeView = {
  activeDisplayMode: 'grid', // 'grid' (cards) or 'table'

  render() {
    return `
      <div class="content-panel">
        <div class="panel-header">
          <div style="display:flex;align-items:center;gap:12px;">
            <h3 class="panel-title">${icons.create('users', 20)} Staff & Employee Management</h3>
            <!-- Grid vs Table Display Toggle -->
            <div style="display:inline-flex;background:#e2e8f0;border-radius:6px;padding:2px;">
              <button id="view-mode-grid" class="btn btn-sm ${this.activeDisplayMode === 'grid' ? 'btn-navy' : 'btn-secondary'}" style="padding:4px 10px;font-size:12px;">
                ${icons.create('grid', 14)} Cards
              </button>
              <button id="view-mode-table" class="btn btn-sm ${this.activeDisplayMode === 'table' ? 'btn-navy' : 'btn-secondary'}" style="padding:4px 10px;font-size:12px;">
                ${icons.create('table', 14)} Table
              </button>
            </div>
          </div>

          <div class="panel-actions">
            <button class="btn btn-navy btn-sm" onclick="window.location.hash='#employee-portal'">
              ${icons.create('smartphone', 14)} Open Staff Self-Portal
            </button>
            <button class="btn btn-primary btn-sm" id="btn-add-employee">
              ${icons.create('plus', 14)} Register New Employee
            </button>
            <button class="btn btn-secondary btn-sm" id="btn-export-emp-csv">
              ${icons.create('download', 14)} CSV
            </button>
          </div>
        </div>

        <!-- Filter & Search Bar -->
        <div style="padding:16px 20px;border-bottom:1px solid var(--border-color);display:flex;gap:12px;flex-wrap:wrap;align-items:center;background:#f8fafc;">
          <input type="text" id="emp-search" class="form-input" placeholder="Search by name, phone or BG code..." style="max-width:280px;">
          <select id="emp-filter-dept" class="form-select" style="max-width:180px;">
            <option value="">All Departments</option>
            <option value="Sales">Sales</option>
            <option value="Billing Counter">Billing Counter</option>
            <option value="Tailoring">Tailoring</option>
            <option value="Warehouse">Warehouse</option>
            <option value="Management">Management</option>
          </select>
          <select id="emp-filter-status" class="form-select" style="max-width:140px;">
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <button class="btn btn-secondary btn-sm" id="btn-filter-emp">Filter</button>
        </div>

        <!-- Dynamic Container for Cards or Table -->
        <div id="employee-container" style="padding:20px;">
          <div class="spinner"></div>
        </div>
      </div>
    `;
  },

  async mount() {
    await this.loadEmployees();

    document.getElementById('btn-add-employee').onclick = () => this.showEmployeeModal();
    document.getElementById('btn-filter-emp').onclick = () => this.loadEmployees();
    document.getElementById('emp-search').onkeyup = (e) => {
      if (e.key === 'Enter') this.loadEmployees();
    };

    document.getElementById('view-mode-grid').onclick = () => {
      this.activeDisplayMode = 'grid';
      this.renderEmployees();
    };

    document.getElementById('view-mode-table').onclick = () => {
      this.activeDisplayMode = 'table';
      this.renderEmployees();
    };

    document.getElementById('btn-export-emp-csv').onclick = async () => {
      try {
        const csv = await api.get('/reports/employees/csv');
        api.downloadCsv(csv, `balaji_employees_${new Date().toISOString().split('T')[0]}.csv`);
        ui.showToast('Employee roster downloaded as CSV.', 'success');
      } catch (err) {
        ui.showToast(err.message, 'error');
      }
    };
  },

  async loadEmployees() {
    const search = document.getElementById('emp-search').value.trim();
    const department = document.getElementById('emp-filter-dept').value;
    const status = document.getElementById('emp-filter-status').value;

    try {
      const res = await api.get('/employees', { search, department, status });
      appState.employees = res.data;
      this.renderEmployees();
    } catch (err) {
      document.getElementById('employee-container').innerHTML = `
        <div style="color:var(--danger);padding:20px;text-align:center;">Error: ${err.message}</div>
      `;
    }
  },

  renderEmployees() {
    const container = document.getElementById('employee-container');
    if (!container) return;

    // Toggle button styles
    const gridBtn = document.getElementById('view-mode-grid');
    const tableBtn = document.getElementById('view-mode-table');
    if (gridBtn && tableBtn) {
      gridBtn.className = `btn btn-sm ${this.activeDisplayMode === 'grid' ? 'btn-navy' : 'btn-secondary'}`;
      tableBtn.className = `btn btn-sm ${this.activeDisplayMode === 'table' ? 'btn-navy' : 'btn-secondary'}`;
    }

    if (appState.employees.length === 0) {
      container.innerHTML = `<div class="empty-state"><h4>No staff members found matching your search.</h4></div>`;
      return;
    }

    if (this.activeDisplayMode === 'grid') {
      // Modern Responsive Cards Layout
      container.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(320px, 1fr));gap:18px;">
          ${appState.employees.map(emp => {
            const initials = emp.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
            const pendingAdv = emp.pending_advances || 0;
            return `
              <div style="background:#ffffff;border:1px solid var(--border-color);border-radius:12px;padding:18px;box-shadow:var(--shadow-sm);display:flex;flex-direction:column;justify-content:space-between;transition:var(--transition);" class="emp-card-hover">
                <div>
                  <div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:12px;">
                    <div style="display:flex;align-items:center;gap:12px;">
                      <div style="width:48px;height:48px;border-radius:50%;background:linear-gradient(135deg, #0f2744, #2563eb);color:white;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:17px;box-shadow:0 3px 8px rgba(37,99,235,0.25);">
                        ${initials}
                      </div>
                      <div>
                        <h4 style="font-size:15px;font-weight:700;color:var(--navy-primary);">${emp.full_name}</h4>
                        <div style="font-size:12px;color:var(--text-muted);">${emp.emp_code} • ${emp.designation}</div>
                      </div>
                    </div>
                    <span class="badge badge-${emp.status}">${emp.status}</span>
                  </div>

                  <div style="background:#f8fafc;border-radius:8px;padding:10px 12px;font-size:12.5px;color:var(--text-secondary);display:flex;flex-direction:column;gap:5px;margin-bottom:10px;">
                    <div style="display:flex;justify-content:space-between;">
                      <span>Start / Joining Date:</span>
                      <strong style="color:#0f2744;">${emp.joining_date}</strong>
                    </div>
                    <div style="display:flex;justify-content:space-between;">
                      <span>Salary Structure:</span>
                      <strong style="color:var(--navy-primary);">
                        ${emp.salary_type === 'monthly' ? `₹${emp.basic_salary.toLocaleString('en-IN')}/mo` : `₹${emp.daily_rate}/day`}
                      </strong>
                    </div>
                    <div style="display:flex;justify-content:space-between;">
                      <span>Active Advances Given:</span>
                      <strong style="color:${pendingAdv > 0 ? '#ef4444' : '#10b981'};">
                        ${pendingAdv > 0 ? `₹${pendingAdv.toLocaleString('en-IN')} (Pending)` : '₹0'}
                      </strong>
                    </div>
                    <div style="display:flex;justify-content:space-between;">
                      <span>Shift Hours:</span>
                      <span>${emp.shift_start} - ${emp.shift_end}</span>
                    </div>
                  </div>

                  <!-- Direct Staff Login & Password Credentials Pill -->
                  <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:8px 12px;font-size:12px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;">
                    <div>
                      <span style="color:#64748b;font-size:11px;">Staff Login ID:</span>
                      <strong style="color:#1e3a8a;font-family:monospace;font-size:13px;margin-left:4px;">
                        ${emp.login_username ? emp.login_username : '<span style="color:#ef4444;font-size:11px;">Not Created</span>'}
                      </strong>
                    </div>
                    ${emp.user_id ? `
                      <button class="btn btn-navy btn-sm" style="padding:3px 8px;font-size:11px;" onclick="employeeView.showPasswordModal(${emp.user_id}, '${emp.full_name}', '${emp.login_username}')">
                        ${icons.create('key', 12)} Reset Pass
                      </button>
                    ` : `
                      <button class="btn btn-secondary btn-sm" style="padding:3px 8px;font-size:11px;" onclick="employeeView.autoCreateLogin(${emp.id}, '${emp.full_name}')">
                        ${icons.create('plus', 12)} Enable Login
                      </button>
                    `}
                  </div>
                </div>

                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;border-top:1px solid #f1f5f9;padding-top:12px;flex-wrap:wrap;">
                  <button class="btn btn-primary btn-sm" style="flex:1;min-width:110px;" onclick="employeeView.showGiveAdvanceModal(${emp.id}, '${emp.full_name}')" title="Give Advance / Kharcha">
                    ${icons.create('wallet', 12)} Give Advance
                  </button>
                  <button class="btn btn-secondary btn-sm" onclick="employeeView.showEmployeeModal(${emp.id})" title="Edit Employee, Salary & Start Date">
                    ${icons.create('edit', 12)} Edit
                  </button>
                  <button class="btn btn-secondary btn-sm" onclick="employeeView.toggleStatus(${emp.id})" title="Toggle Active / Inactive">
                    ${emp.status === 'active' ? icons.create('pause', 12) : icons.create('play', 12)}
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else {
      // Classic Table View
      container.innerHTML = `
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Employee Name</th>
                <th>Staff Login ID</th>
                <th>Start Date</th>
                <th>Basic Salary</th>
                <th>Advance Given</th>
                <th>Shift Time</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${appState.employees.map(emp => {
                const pendingAdv = emp.pending_advances || 0;
                return `
                  <tr>
                    <td><strong>${emp.emp_code}</strong></td>
                    <td>
                      <div style="font-weight:600;color:var(--navy-primary);">${emp.full_name}</div>
                      <div style="font-size:11px;color:var(--text-muted);">${emp.designation} • ${emp.phone}</div>
                    </td>
                    <td>
                      ${emp.login_username ? `
                        <div style="display:flex;align-items:center;gap:6px;">
                          <code style="background:#eff6ff;color:#1e40af;font-weight:700;padding:2px 6px;border-radius:4px;">${emp.login_username}</code>
                          <button class="btn btn-navy btn-sm" style="padding:2px 6px;font-size:10px;" onclick="employeeView.showPasswordModal(${emp.user_id}, '${emp.full_name}', '${emp.login_username}')" title="Change Password">
                            ${icons.create('key', 12)}
                          </button>
                        </div>
                      ` : `
                        <button class="btn btn-secondary btn-sm" style="padding:2px 6px;font-size:11px;" onclick="employeeView.autoCreateLogin(${emp.id}, '${emp.full_name}')">
                          ${icons.create('plus', 11)} Enable
                        </button>
                      `}
                    </td>
                    <td>${emp.joining_date}</td>
                    <td>
                      <strong style="color:var(--navy-primary);">
                        ${emp.salary_type === 'monthly' ? `₹${emp.basic_salary.toLocaleString('en-IN')}/mo` : `₹${emp.daily_rate}/day`}
                      </strong>
                    </td>
                    <td>
                      <span style="font-weight:700;color:${pendingAdv > 0 ? '#ef4444' : '#10b981'};">
                        ${pendingAdv > 0 ? `₹${pendingAdv.toLocaleString('en-IN')}` : '₹0'}
                      </span>
                    </td>
                    <td>${emp.shift_start} - ${emp.shift_end}</td>
                    <td><span class="badge badge-${emp.status}">${emp.status}</span></td>
                    <td>
                      <div style="display:flex;gap:4px;">
                        <button class="btn btn-primary btn-sm" style="padding:3px 8px;font-size:11px;" onclick="employeeView.showGiveAdvanceModal(${emp.id}, '${emp.full_name}')" title="Give Advance">
                          ${icons.create('wallet', 11)} Advance
                        </button>
                        <button class="btn btn-secondary btn-sm" style="padding:3px 8px;font-size:11px;" onclick="employeeView.showEmployeeModal(${emp.id})" title="Edit Employee">
                          ${icons.create('edit', 11)} Edit
                        </button>
                        <button class="btn btn-secondary btn-sm" style="padding:3px 8px;font-size:11px;" onclick="employeeView.toggleStatus(${emp.id})">
                          ${emp.status === 'active' ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    }
  },

  showEmployeeModal(empId = null) {
    const isEdit = !!empId;
    const emp = isEdit ? appState.employees.find(e => e.id === empId) : null;

    const bodyHtml = `
      <form id="emp-form">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
          <div class="form-group">
            <label class="form-label">Full Name *</label>
            <input type="text" id="emp-modal-name" class="form-input" required value="${emp ? emp.full_name : ''}" placeholder="e.g. Ramesh Kumar">
          </div>
          <div class="form-group">
            <label class="form-label">Phone Number *</label>
            <input type="tel" id="emp-modal-phone" class="form-input" required value="${emp ? emp.phone : ''}" placeholder="10-digit mobile number">
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
          <div class="form-group">
            <label class="form-label">Email (Optional)</label>
            <input type="email" id="emp-modal-email" class="form-input" value="${emp && emp.email ? emp.email : ''}" placeholder="staff@balajigarments.com">
          </div>
          <div class="form-group">
            <label class="form-label">Start Date / Joining Date *</label>
            <input type="date" id="emp-modal-joining" class="form-input" required value="${emp ? emp.joining_date : new Date().toISOString().split('T')[0]}">
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
          <div class="form-group">
            <label class="form-label">Designation *</label>
            <input type="text" id="emp-modal-desig" class="form-input" required value="${emp ? emp.designation : ''}" placeholder="e.g. Sales Executive / Cashier">
          </div>
          <div class="form-group">
            <label class="form-label">Department *</label>
            <select id="emp-modal-dept" class="form-select">
              <option value="Sales" ${emp && emp.department === 'Sales' ? 'selected' : ''}>Sales Counter</option>
              <option value="Billing Counter" ${emp && emp.department === 'Billing Counter' ? 'selected' : ''}>Billing Counter</option>
              <option value="Tailoring" ${emp && emp.department === 'Tailoring' ? 'selected' : ''}>Tailoring & Alterations</option>
              <option value="Warehouse" ${emp && emp.department === 'Warehouse' ? 'selected' : ''}>Warehouse & Inventory</option>
              <option value="Management" ${emp && emp.department === 'Management' ? 'selected' : ''}>Store Management</option>
            </select>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
          <div class="form-group">
            <label class="form-label">Salary Model *</label>
            <select id="emp-modal-type" class="form-select" onchange="employeeView.toggleSalaryFields()">
              <option value="monthly" ${emp && emp.salary_type === 'monthly' ? 'selected' : ''}>Monthly Fixed Salary</option>
              <option value="daily" ${emp && emp.salary_type === 'daily' ? 'selected' : ''}>Daily Wage</option>
            </select>
          </div>
          <div class="form-group" id="emp-modal-basic-group">
            <label class="form-label">Monthly Basic Salary (₹) *</label>
            <input type="number" id="emp-modal-basic" class="form-input" value="${emp ? emp.basic_salary : '20000'}">
          </div>
          <div class="form-group" id="emp-modal-daily-group" style="display:none;">
            <label class="form-label">Daily Wage Rate (₹) *</label>
            <input type="number" id="emp-modal-daily" class="form-input" value="${emp ? emp.daily_rate : '800'}">
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
          <div class="form-group">
            <label class="form-label">Shift Start Time</label>
            <input type="time" id="emp-modal-start" class="form-input" value="${emp ? emp.shift_start : '09:30'}">
          </div>
          <div class="form-group">
            <label class="form-label">Shift End Time</label>
            <input type="time" id="emp-modal-end" class="form-input" value="${emp ? emp.shift_end : '20:30'}">
          </div>
        </div>

        <!-- Advance Kitna Diya / Optional Advance Field -->
        <div style="background:#fefce8;border:1px solid #fde047;border-radius:10px;padding:12px;margin-top:6px;">
          <div style="font-weight:700;color:#854d0e;font-size:13px;margin-bottom:6px;">
            💰 ${isEdit ? 'Give Additional Advance (Optional)' : 'Initial Advance Kitna Diya? (Optional)'}
          </div>
          <div style="display:grid;grid-template-columns:1fr 1.5fr;gap:10px;">
            <div class="form-group" style="margin-bottom:0;">
              <label class="form-label" style="font-size:11px;">Advance Amount (₹)</label>
              <input type="number" id="emp-modal-advance-amount" class="form-input" placeholder="e.g. 2000" min="0">
            </div>
            <div class="form-group" style="margin-bottom:0;">
              <label class="form-label" style="font-size:11px;">Reason / Purpose</label>
              <input type="text" id="emp-modal-advance-reason" class="form-input" placeholder="${isEdit ? 'e.g. Mid-month emergency' : 'e.g. Joining Advance / Kharcha'}">
            </div>
          </div>
          <span style="font-size:11px;color:#a16207;margin-top:4px;display:block;">
            * Yeh advance amount employee ke portal par bhi show hoga aur monthly payroll calculate karte waqt deduct hoga.
          </span>
        </div>

        ${!isEdit ? `
          <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:14px;margin-top:10px;">
            <div style="font-weight:700;color:var(--navy-primary);font-size:13px;margin-bottom:8px;">
              🔑 Staff Mobile Login Credentials (Auto-Created)
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label">User ID / Username *</label>
                <input type="text" id="emp-modal-login-user" class="form-input" placeholder="Assign username">
              </div>
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label">Password *</label>
                <input type="password" id="emp-modal-login-pwd" class="form-input" placeholder="Assign password">
              </div>
            </div>
            <span style="font-size:11px;color:var(--text-muted);margin-top:4px;display:block;">
              Staff will use this User ID and Password to sign into staff.html directly.
            </span>
          </div>
        ` : ''}
      </form>
    `;

    const footerHtml = `
      <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
      <button class="btn btn-navy" id="btn-save-emp">${isEdit ? 'Update Details' : 'Register Employee'}</button>
    `;

    ui.openModal(isEdit ? `Edit Staff Member: ${emp.full_name}` : 'Register New Employee', bodyHtml, footerHtml);
    this.toggleSalaryFields();

    // Auto-suggest login username from employee's first name
    const nameInput = document.getElementById('emp-modal-name');
    const userInput = document.getElementById('emp-modal-login-user');
    if (nameInput && userInput) {
      nameInput.addEventListener('input', () => {
        if (!userInput.dataset.manual) {
          userInput.value = nameInput.value.trim().split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
        }
      });
      userInput.addEventListener('input', () => {
        userInput.dataset.manual = 'true';
      });
    }

    document.getElementById('btn-save-emp').onclick = async () => {
      const full_name = document.getElementById('emp-modal-name').value.trim();
      const phone = document.getElementById('emp-modal-phone').value.trim();
      const email = document.getElementById('emp-modal-email').value.trim();
      const joining_date = document.getElementById('emp-modal-joining').value;
      const designation = document.getElementById('emp-modal-desig').value.trim();
      const department = document.getElementById('emp-modal-dept').value;
      const salary_type = document.getElementById('emp-modal-type').value;
      const basic_salary = parseFloat(document.getElementById('emp-modal-basic').value || '0');
      const daily_rate = parseFloat(document.getElementById('emp-modal-daily').value || '0');
      const shift_start = document.getElementById('emp-modal-start').value;
      const shift_end = document.getElementById('emp-modal-end').value;

      const advance_amount = parseFloat(document.getElementById('emp-modal-advance-amount')?.value || '0');
      const advance_reason = document.getElementById('emp-modal-advance-reason')?.value.trim();

      if (!full_name || !phone || !designation || !joining_date) {
        return ui.showToast('Please fill all required fields.', 'warning');
      }

      try {
        if (isEdit) {
          await api.put(`/employees/${empId}`, {
            full_name, phone, email, joining_date, designation, department,
            salary_type, basic_salary, daily_rate, shift_start, shift_end,
            advance_amount: advance_amount > 0 ? advance_amount : undefined,
            advance_reason
          });
          ui.showToast('Employee details, salary & start date updated successfully.', 'success');
        } else {
          const login_username = document.getElementById('emp-modal-login-user')?.value.trim();
          const login_password = document.getElementById('emp-modal-login-pwd')?.value.trim();
          await api.post('/employees', {
            full_name, phone, email, joining_date, designation, department,
            salary_type, basic_salary, daily_rate, shift_start, shift_end,
            advance_amount: advance_amount > 0 ? advance_amount : undefined,
            advance_reason,
            login_username, login_password
          });
          ui.showToast('New employee registered and Staff Login created!', 'success');
        }
        ui.closeModal();
        this.loadEmployees();
      } catch (err) {
        ui.showToast(err.message, 'error');
      }
    };
  },

  showGiveAdvanceModal(empId, fullName) {
    const bodyHtml = `
      <form id="quick-advance-form">
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin-bottom:14px;font-size:13px;">
          Staff Member: <strong style="color:var(--navy-primary);">${fullName}</strong>
        </div>
        <div class="form-group">
          <label class="form-label">Advance Amount (₹) *</label>
          <input type="number" id="quick-adv-amount" class="form-input" placeholder="e.g. 2000" min="100" required autofocus>
        </div>
        <div class="form-group">
          <label class="form-label">Date of Advance *</label>
          <input type="date" id="quick-adv-date" class="form-input" value="${new Date().toISOString().split('T')[0]}" required>
        </div>
        <div class="form-group">
          <label class="form-label">Reason / Purpose</label>
          <input type="text" id="quick-adv-reason" class="form-input" placeholder="e.g. Festival advance, Medical expense, Personal loan">
        </div>
        <div style="font-size:11.5px;color:#64748b;margin-top:6px;">
          * Yeh entry automatically employee ke Staff Portal par reflect hogi aur is month ke salary slip mein deduct hogi.
        </div>
      </form>
    `;

    ui.openModal(
      `Issue Advance / Kharcha: ${fullName}`,
      bodyHtml,
      `
        <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
        <button class="btn btn-navy" id="btn-save-quick-adv">Confirm & Issue Advance</button>
      `
    );

    document.getElementById('btn-save-quick-adv').onclick = async () => {
      const amount = parseFloat(document.getElementById('quick-adv-amount').value || '0');
      const advance_date = document.getElementById('quick-adv-date').value;
      const reason = document.getElementById('quick-adv-reason').value.trim();

      if (!amount || amount <= 0) {
        return ui.showToast('Please enter a valid advance amount.', 'warning');
      }

      try {
        await api.post('/salary/advances', {
          employee_id: empId,
          amount,
          advance_date,
          reason: reason || 'Salary Advance'
        });
        ui.showToast(`Advance of ₹${amount.toLocaleString('en-IN')} issued to ${fullName}.`, 'success');
        ui.closeModal();
        this.loadEmployees();
      } catch (err) {
        ui.showToast(err.message, 'error');
      }
    };
  },

  toggleSalaryFields() {
    const type = document.getElementById('emp-modal-type')?.value;
    const basicGroup = document.getElementById('emp-modal-basic-group');
    const dailyGroup = document.getElementById('emp-modal-daily-group');
    if (!basicGroup || !dailyGroup) return;

    if (type === 'monthly') {
      basicGroup.style.display = 'block';
      dailyGroup.style.display = 'none';
    } else {
      basicGroup.style.display = 'none';
      dailyGroup.style.display = 'block';
    }
  },

  async toggleStatus(empId) {
    try {
      const res = await api.patch(`/employees/${empId}/toggle-status`);
      ui.showToast(res.message, 'info');
      this.loadEmployees();
    } catch (err) {
      ui.showToast(err.message, 'error');
    }
  },

  showPasswordModal(userId, fullName, username) {
    const bodyHtml = `
      <form id="emp-pwd-form">
        <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:12px;margin-bottom:14px;font-size:13px;">
          Staff Member: <strong style="color:var(--navy-primary);">${fullName}</strong><br>
          Login User ID: <code style="font-weight:700;color:#2563eb;">${username}</code>
        </div>
        <div class="form-group">
          <label class="form-label">Set New Password *</label>
          <input type="text" id="emp-new-password" class="form-input" placeholder="Enter new password (min 4 characters)" required autocomplete="off">
          <span style="font-size:11px;color:var(--text-muted);margin-top:4px;display:block;">
            The employee will use this new password immediately on the staff login portal.
          </span>
        </div>
      </form>
    `;

    ui.openModal(
      `Change Password: ${fullName}`,
      bodyHtml,
      `
        <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
        <button class="btn btn-navy" id="btn-save-emp-pwd">Update Password</button>
      `
    );

    document.getElementById('btn-save-emp-pwd').onclick = async () => {
      const new_password = document.getElementById('emp-new-password').value.trim();
      if (!new_password || new_password.length < 4) {
        return ui.showToast('Password must be at least 4 characters long.', 'warning');
      }
      try {
        await api.post(`/users/${userId}/update-password`, { new_password });
        ui.showToast(`Password updated successfully for ${fullName} (${username})!`, 'success');
        ui.closeModal();
      } catch (err) {
        ui.showToast(err.message, 'error');
      }
    };
  },

  async autoCreateLogin(empId, fullName) {
    const defaultUser = fullName.trim().split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
    try {
      await api.post('/users', {
        username: defaultUser,
        password: 'staff123',
        employee_id: empId,
        role: 'staff',
        full_name: fullName
      });
      ui.showToast(`Staff Login '${defaultUser}' created with password 'staff123'!`, 'success');
      this.loadEmployees();
    } catch (err) {
      ui.showToast(err.message, 'error');
    }
  }
};
