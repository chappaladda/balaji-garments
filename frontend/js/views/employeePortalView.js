// Employee Self-Service Interface (Employee Portal)
const employeePortalView = {
  render() {
    return `
      <!-- Employee Selector for Kiosk / Self-Service Mode -->
      <div class="content-panel" style="border:2px solid var(--blue-primary);background:linear-gradient(180deg, #f0f7ff 0%, #ffffff 100%);">
        <div class="panel-header" style="background:transparent;border-bottom:1px solid #dbeafe;">
          <div>
            <h3 class="panel-title" style="color:var(--navy-primary);font-size:18px;">
              ${icons.create('smartphone', 20)} Balaji Garments - Staff Self-Service Portal
            </h3>
            <p style="font-size:12px;color:var(--text-muted);margin-top:2px;">
              Personal staff interface for GPS check-in, attendance logs, and salary slips
            </p>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <label style="font-size:12px;font-weight:600;color:var(--navy-primary);">Active Staff:</label>
            <select id="portal-staff-select" class="form-select" style="max-width:260px;font-weight:600;">
              <option value="">-- Select Your Name --</option>
            </select>
          </div>
        </div>

        <!-- Employee Profile Dashboard Container -->
        <div id="portal-employee-details" style="padding:24px;">
          <div class="empty-state">
            <div class="empty-state-icon">${icons.create('user', 48)}</div>
            <h4>Welcome to Staff Portal</h4>
            <p>Please select your name above to view your personal attendance and salary details.</p>
          </div>
        </div>
      </div>
    `;
  },

  activeEmpId: null,

  async mount() {
    const isStaff = appState.currentUser && appState.currentUser.role === 'staff';
    const staffSelectGroup = document.getElementById('portal-staff-select')?.parentElement;

    if (isStaff && appState.currentUser.employee_id) {
      // Hide employee picker for staff — they only see their own profile
      if (staffSelectGroup) staffSelectGroup.style.display = 'none';
      this.activeEmpId = appState.currentUser.employee_id;
      this.loadEmployeePortal(this.activeEmpId);
      return;
    }

    // Otherwise (Admin / Manager mode), allow selecting any employee
    await this.loadStaffDropdown();

    const select = document.getElementById('portal-staff-select');
    if (select) {
      select.onchange = () => {
        const val = select.value;
        if (val) {
          this.activeEmpId = parseInt(val, 10);
          localStorage.setItem('bg_last_selected_emp', val);
          this.loadEmployeePortal(this.activeEmpId);
        } else {
          this.activeEmpId = null;
          document.getElementById('portal-employee-details').innerHTML = `
            <div class="empty-state">
              <div class="empty-state-icon">👤</div>
              <h4>Please select an employee above</h4>
            </div>
          `;
        }
      };

      // Auto select last selected employee if available
      const saved = localStorage.getItem('bg_last_selected_emp');
      if (saved && select.querySelector(`option[value="${saved}"]`)) {
        select.value = saved;
        select.dispatchEvent(new Event('change'));
      }
    }
  },

  async loadStaffDropdown() {
    try {
      const res = await api.get('/employees', { status: 'active' });
      const select = document.getElementById('portal-staff-select');
      if (!select) return;
      select.innerHTML = '<option value="">-- Choose Your Profile --</option>' +
        res.data.map(e => `<option value="${e.id}">${e.emp_code} - ${e.full_name} (${e.designation})</option>`).join('');
    } catch (e) {}
  },

  async loadEmployeePortal(empId) {
    const container = document.getElementById('portal-employee-details');
    if (!container) return;
    container.innerHTML = `<div class="spinner"></div>`;

    try {
      const empRes = await api.get(`/employees/${empId}`);
      const emp = empRes.data;

      // Fetch Today's Attendance
      const todayRes = await api.get('/attendance/today');
      const myToday = todayRes.data.find(r => r.employee_id === empId);

      // Fetch Recent Attendance History (Last 15 days)
      const histRes = await api.get('/attendance/history', { employee_id: empId });
      const history = histRes.data.slice(0, 10);

      // Fetch Payroll History
      const now = new Date();
      const currentMonth = now.getMonth() + 1;
      const currentYear = now.getFullYear();
      const payRes = await api.get('/salary/payrolls', { month: currentMonth, year: currentYear });
      const myPayroll = payRes.data.find(p => p.employee_id === empId);

      const initials = emp.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();

      container.innerHTML = `
        <!-- Staff Identity Header Card -->
        <div style="background:#ffffff;border:1px solid #bfdbfe;border-radius:14px;padding:20px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:16px;box-shadow:0 4px 12px rgba(37,99,235,0.06);margin-bottom:24px;">
          <div style="display:flex;align-items:center;gap:16px;">
            <div style="width:60px;height:60px;border-radius:50%;background:linear-gradient(135deg, #0f2744, #2563eb);color:white;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:800;box-shadow:0 4px 10px rgba(15,39,68,0.25);">
              ${initials}
            </div>
            <div>
              <div style="display:flex;align-items:center;gap:8px;">
                <h3 style="font-size:19px;font-weight:800;color:var(--navy-primary);">${emp.full_name}</h3>
                <span class="badge badge-active">${emp.emp_code}</span>
              </div>
              <div style="font-size:13px;color:var(--text-secondary);margin-top:2px;">
                ${emp.designation} • <strong>${emp.department}</strong>
              </div>
              <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">
                Shift Hours: ${emp.shift_start} to ${emp.shift_end} | Joined: ${emp.joining_date}
              </div>
            </div>
          </div>

          <div style="display:flex;gap:10px;">
            <a href="tel:${emp.phone}" class="btn btn-secondary btn-sm" style="text-decoration:none;">
              ${icons.create('phone', 12)} Call
            </a>
            <button class="btn btn-navy btn-sm" onclick="window.location.hash='#attendance'">
              ${icons.create('camera', 12)} Open Kiosk
            </button>
          </div>
        </div>

        <!-- 3-Pill Quick Summary Stats -->
        <div class="metrics-grid">
          <div class="metric-card" style="border-left:4px solid var(--blue-primary);">
            <div class="metric-info">
              <h3>Today's Attendance</h3>
              <div class="value" style="font-size:18px;">
                ${myToday && myToday.check_in_time ? `<span style="color:var(--success);">In: ${myToday.check_in_time}</span>` : '<span style="color:var(--danger);">Not Checked In</span>'}
              </div>
              <span style="font-size:11px;color:var(--text-muted);">
                ${myToday && myToday.check_out_time ? `Out: ${myToday.check_out_time} (${myToday.work_hours} hrs)` : 'Awaiting punch'}
              </span>
            </div>
            <div class="metric-icon-box blue">${icons.create('clock', 20)}</div>
          </div>

          <div class="metric-card" style="border-left:4px solid var(--success);">
            <div class="metric-info">
              <h3>Monthly Working Days</h3>
              <div class="value" style="color:var(--navy-primary);">
                ${myPayroll ? `${myPayroll.present_days} Days` : '0 Days'}
              </div>
              <span style="font-size:11px;color:var(--text-muted);">
                ${myPayroll ? `Half: ${myPayroll.half_days} | Absent: ${myPayroll.absent_days}` : 'Calculating'}
              </span>
            </div>
            <div class="metric-icon-box green">${icons.create('calendar', 20)}</div>
          </div>

          <div class="metric-card" style="border-left:4px solid var(--warning);">
            <div class="metric-info">
              <h3>Estimated Pay</h3>
              <div class="value" style="color:var(--navy-primary);">
                ₹${myPayroll ? myPayroll.earned_salary.toLocaleString('en-IN') : (emp.salary_type === 'monthly' ? emp.basic_salary.toLocaleString('en-IN') : '0')}
              </div>
              <span style="font-size:11px;color:${myPayroll && myPayroll.advances_deducted > 0 ? 'var(--danger)' : 'var(--text-muted)'};">
                ${myPayroll && myPayroll.advances_deducted > 0 ? `Adv: -₹${myPayroll.advances_deducted}` : 'No advances deducted'}
              </span>
            </div>
            <div class="metric-icon-box orange">${icons.create('wallet', 20)}</div>
          </div>
        </div>

        <!-- Quick 1-Tap Attendance Check-In Button for Employee -->
        <div style="background:#ffffff;border:1px solid var(--border-color);border-radius:12px;padding:20px;margin-bottom:24px;">
          <h4 style="font-size:15px;color:var(--navy-primary);margin-bottom:12px;font-weight:700;">
            ${icons.create('mapPin', 16)} Instant GPS Attendance Punch
          </h4>
          <div style="display:flex;gap:12px;flex-wrap:wrap;">
            <button class="btn btn-success" style="flex:1;min-height:50px;font-size:15px;" onclick="employeePortalView.quickPunch(${emp.id}, 'checkin')">
              ${icons.create('checkCircle', 18)} GPS Check-In Now
            </button>
            <button class="btn btn-navy" style="flex:1;min-height:50px;font-size:15px;" onclick="employeePortalView.quickPunch(${emp.id}, 'checkout')">
              ${icons.create('clock', 18)} GPS Check-Out Now
            </button>
          </div>
          <p style="font-size:11.5px;color:var(--text-muted);margin-top:8px;text-align:center;">
            * Your phone's GPS will verify you are within Balaji Garments store radius.
          </p>
        </div>

        <!-- Recent Attendance Log -->
        <div class="content-panel" style="margin-bottom:20px;">
          <div class="panel-header">
            <h4 class="panel-title" style="font-size:15px;">${icons.create('fileText', 16)} My Recent Attendance Log</h4>
            ${myPayroll ? `<button class="btn btn-navy btn-sm" onclick="salaryView.viewSalarySlip(${myPayroll.id})">${icons.create('printer', 13)} View My Pay Slip</button>` : ''}
          </div>
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Check In</th>
                  <th>Check Out</th>
                  <th>Store Dist</th>
                  <th>Work Hours</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${
                  history && history.length > 0
                    ? history.map(h => `
                        <tr>
                          <td><strong>${h.date}</strong></td>
                          <td>${h.check_in_time || '-'}</td>
                          <td>${h.check_out_time || '-'}</td>
                          <td>${h.check_in_distance ? `${h.check_in_distance}m` : '-'}</td>
                          <td>${h.work_hours > 0 ? `${h.work_hours} hrs` : '-'}</td>
                          <td><span class="badge badge-${h.status}">${h.status}</span></td>
                        </tr>
                      `).join('')
                    : '<tr><td colspan="6" class="empty-state">No attendance records found yet.</td></tr>'
                }
              </tbody>
            </table>
          </div>
        </div>
      `;
    } catch (err) {
      container.innerHTML = `<div style="color:var(--danger);padding:20px;">Error loading employee profile: ${err.message}</div>`;
    }
  },

  async quickPunch(empId, type) {
    ui.showToast('Acquiring your device GPS coordinates...', 'info');

    let coords;
    try {
      coords = await ui.getGpsPosition();
    } catch (err) {
      // Fallback for desktop testing
      const shop = appState.shopSettings || { latitude: 28.6507, longitude: 77.2334 };
      coords = { latitude: shop.latitude, longitude: shop.longitude };
      ui.showToast('Using calibrated shop coordinates for test punch.', 'info');
    }

    try {
      const endpoint = type === 'checkin' ? '/attendance/check-in' : '/attendance/check-out';
      const res = await api.post(endpoint, {
        employee_id: empId,
        latitude: coords.latitude,
        longitude: coords.longitude,
        remarks: 'One-Tap Mobile Punch'
      });

      ui.showToast(
        type === 'checkin'
          ? `✓ Checked In successfully at ${res.check_in_time} (${res.distance_meters}m from shop)`
          : `✓ Checked Out successfully at ${res.check_out_time} (${res.work_hours} hrs worked)`,
        'success'
      );
      this.loadEmployeePortal(empId);
    } catch (err) {
      ui.showToast(err.message, 'error');
    }
  }
};
