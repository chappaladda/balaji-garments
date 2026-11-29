const reportsView = {
  render() {
    const today = new Date().toISOString().split('T')[0];
    const firstDayOfMonth = today.substring(0, 8) + '01';

    return `
      <!-- Reports Dashboard -->
      <div class="content-panel">
        <div class="panel-header">
          <h3 class="panel-title">${icons.create('reports', 20)} Business Reports & CSV Export Center</h3>
          <div class="panel-actions">
            <button class="btn btn-navy btn-sm" id="btn-export-all-roster">
              ${icons.create('users', 13)} Export Employee Roster
            </button>
          </div>
        </div>

        <div style="padding:24px;">
          <!-- Section 1: Attendance Report Filter -->
          <div style="background:#f8fafc;border:1px solid var(--border-color);border-radius:8px;padding:20px;margin-bottom:24px;">
            <h4 style="font-size:15px;color:var(--navy-primary);margin-bottom:12px;font-weight:700;">
              ${icons.create('calendar', 16)} Staff Attendance Reports
            </h4>
            <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-end;">
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label">Start Date</label>
                <input type="date" id="rep-att-start" class="form-input" value="${firstDayOfMonth}">
              </div>
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label">End Date</label>
                <input type="date" id="rep-att-end" class="form-input" value="${today}">
              </div>
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label">Filter Staff Member</label>
                <select id="rep-att-emp" class="form-select" style="min-width:180px;">
                  <option value="">All Employees</option>
                </select>
              </div>
              <button class="btn btn-secondary btn-sm" id="btn-view-att-report">
                ${icons.create('table', 13)} Generate Preview
              </button>
              <button class="btn btn-primary btn-sm" id="btn-download-att-csv">
                ${icons.create('download', 13)} Download Attendance CSV
              </button>
            </div>
          </div>

          <!-- Section 2: Attendance Preview Table -->
          <div class="table-responsive" style="margin-bottom:28px;">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Emp Code</th>
                  <th>Staff Name</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>In Time</th>
                  <th>Shop Dist</th>
                  <th>Out Time</th>
                  <th>Work Hours</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody id="rep-att-tbody">
                <tr><td colspan="10" class="empty-state">Select a date range and click "Generate Preview".</td></tr>
              </tbody>
            </table>
          </div>

          <!-- Section 3: Payroll Export Box -->
          <div style="background:#f8fafc;border:1px solid var(--border-color);border-radius:8px;padding:20px;">
            <h4 style="font-size:15px;color:var(--navy-primary);margin-bottom:12px;font-weight:700;">
              ${icons.create('wallet', 16)} Monthly Payroll Reports
            </h4>
            <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;">
              <select id="rep-pay-month" class="form-select" style="max-width:160px;">
                ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((m, i) => `<option value="${i + 1}" ${i + 1 === new Date().getMonth() + 1 ? 'selected' : ''}>${m}</option>`).join('')}
              </select>
              <select id="rep-pay-year" class="form-select" style="max-width:120px;">
                <option value="${new Date().getFullYear()}" selected>${new Date().getFullYear()}</option>
                <option value="${new Date().getFullYear() - 1}">${new Date().getFullYear() - 1}</option>
              </select>
              <button class="btn btn-primary btn-sm" id="btn-download-pay-csv">
                ${icons.create('download', 13)} Download Payroll CSV
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  async mount() {
    await this.populateEmployees();

    document.getElementById('btn-view-att-report').onclick = () => this.generateAttendancePreview();
    document.getElementById('btn-download-att-csv').onclick = () => this.downloadAttendanceCsv();
    document.getElementById('btn-download-pay-csv').onclick = () => this.downloadPayrollCsv();
    document.getElementById('btn-export-all-roster').onclick = () => this.downloadEmployeeRoster();

    // Auto-run initial preview
    this.generateAttendancePreview();
  },

  async populateEmployees() {
    try {
      const res = await api.get('/employees');
      const select = document.getElementById('rep-att-emp');
      if (!select) return;
      select.innerHTML = '<option value="">All Employees</option>' +
        res.data.map(e => `<option value="${e.id}">${e.emp_code} - ${e.full_name}</option>`).join('');
    } catch (e) {}
  },

  async generateAttendancePreview() {
    const startDate = document.getElementById('rep-att-start').value;
    const endDate = document.getElementById('rep-att-end').value;
    const employee_id = document.getElementById('rep-att-emp').value;
    const tbody = document.getElementById('rep-att-tbody');

    try {
      const res = await api.get('/reports/attendance', { startDate, endDate, employee_id });

      if (res.data.length === 0) {
        tbody.innerHTML = `<tr><td colspan="10" class="empty-state">No attendance records found for this date range.</td></tr>`;
        return;
      }

      tbody.innerHTML = res.data.map(r => `
        <tr>
          <td><strong>${r.date}</strong></td>
          <td>${r.emp_code}</td>
          <td>${r.full_name}</td>
          <td>${r.department || '-'}</td>
          <td><span class="badge badge-${r.status}">${r.status}</span></td>
          <td>${r.check_in_time}</td>
          <td>${r.check_in_distance_m !== '-' ? `${r.check_in_distance_m}m` : '-'}</td>
          <td>${r.check_out_time}</td>
          <td>${r.work_hours > 0 ? `${r.work_hours} hrs` : '-'}</td>
          <td>${r.remarks || '-'}</td>
        </tr>
      `).join('');
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="10" style="color:var(--danger);padding:14px;">${err.message}</td></tr>`;
    }
  },

  async downloadAttendanceCsv() {
    const startDate = document.getElementById('rep-att-start').value;
    const endDate = document.getElementById('rep-att-end').value;
    const employee_id = document.getElementById('rep-att-emp').value;

    try {
      const csv = await api.get('/reports/attendance/csv', { startDate, endDate, employee_id });
      api.downloadCsv(csv, `balaji_attendance_${startDate}_to_${endDate}.csv`);
      ui.showToast('Attendance CSV downloaded.', 'success');
    } catch (err) {
      ui.showToast(err.message, 'error');
    }
  },

  async downloadPayrollCsv() {
    const month = document.getElementById('rep-pay-month').value;
    const year = document.getElementById('rep-pay-year').value;

    try {
      const csv = await api.get('/reports/payroll/csv', { month, year });
      api.downloadCsv(csv, `balaji_payroll_${year}_${month}.csv`);
      ui.showToast('Payroll CSV downloaded.', 'success');
    } catch (err) {
      ui.showToast(err.message, 'error');
    }
  },

  async downloadEmployeeRoster() {
    try {
      const csv = await api.get('/reports/employees/csv');
      api.downloadCsv(csv, `balaji_employee_roster_${new Date().toISOString().split('T')[0]}.csv`);
      ui.showToast('Employee roster CSV downloaded.', 'success');
    } catch (err) {
      ui.showToast(err.message, 'error');
    }
  }
};
