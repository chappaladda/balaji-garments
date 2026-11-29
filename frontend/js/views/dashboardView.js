const dashboardView = {
  async render() {
    return `
      <div id="dashboard-content">
        <div class="spinner"></div>
      </div>
    `;
  },

  async mount() {
    const container = document.getElementById('dashboard-content');
    if (!container) return;

    try {
      const data = await api.get('/reports/dashboard');
      const m = data.metrics;

      container.innerHTML = `
        <!-- Metrics Grid -->
        <div class="metrics-grid">
          <div class="metric-card">
            <div class="metric-info">
              <h3>Active Staff</h3>
              <div class="value">${m.total_employees}</div>
            </div>
            <div class="metric-icon-box blue">${icons.create('users', 22)}</div>
          </div>

          <div class="metric-card">
            <div class="metric-info">
              <h3>Present Today</h3>
              <div class="value">${m.present_today}</div>
            </div>
            <div class="metric-icon-box green">${icons.create('checkCircle', 22)}</div>
          </div>

          <div class="metric-card">
            <div class="metric-info">
              <h3>Half Day / Late</h3>
              <div class="value">${m.half_day_today}</div>
            </div>
            <div class="metric-icon-box orange">${icons.create('clock', 22)}</div>
          </div>

          <div class="metric-card">
            <div class="metric-info">
              <h3>Absent Today</h3>
              <div class="value">${m.absent_today}</div>
            </div>
            <div class="metric-icon-box red">${icons.create('calendar', 22)}</div>
          </div>

          <div class="metric-card">
            <div class="metric-info">
              <h3>Monthly Payroll</h3>
              <div class="value">₹${m.current_month_payable.toLocaleString('en-IN')}</div>
            </div>
            <div class="metric-icon-box blue">${icons.create('wallet', 22)}</div>
          </div>

          <div class="metric-card">
            <div class="metric-info">
              <h3>Salary Balance Due</h3>
              <div class="value" style="color:var(--danger)">₹${m.pending_salary_balance.toLocaleString('en-IN')}</div>
            </div>
            <div class="metric-icon-box orange">${icons.create('creditCard', 22)}</div>
          </div>
        </div>

        <!-- Quick Operations Banner -->
        <div class="content-panel dash-quick-banner" style="padding:18px 20px;background:linear-gradient(135deg, #0f2744, #1e3a8a);color:white;border-radius:12px;">
          <div>
            <h3 style="font-size:16px;font-weight:700;">Balaji Garments Quick Actions</h3>
            <p style="font-size:12.5px;opacity:0.88;margin-top:4px;">Manage store daily check-ins, staff records, and payroll from one central system.</p>
          </div>
          <div class="dash-quick-btns" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px;">
            <button class="btn btn-primary" onclick="window.location.hash='#attendance'">
              ${icons.create('camera', 14)} Record GPS Check-in
            </button>
            <button class="btn btn-secondary" onclick="window.location.hash='#employees'">
              ${icons.create('plus', 14)} Register Employee
            </button>
            <button class="btn btn-secondary" onclick="window.location.hash='#salary'">
              ${icons.create('wallet', 14)} Run Monthly Payroll
            </button>
          </div>
        </div>

        <!-- Recent Check-ins Panel -->
        <div class="content-panel" style="border-radius:12px;">
          <div class="panel-header">
            <h3 class="panel-title">${icons.create('mapPin', 18)} Today's Staff Check-in Activity</h3>
            <button class="btn btn-secondary btn-sm" onclick="dashboardView.mount()">
              ${icons.create('refresh', 13)} Refresh
            </button>
          </div>
          <div class="mobile-table-hint">👆 Swipe left/right to view all columns</div>
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Emp Code</th>
                  <th>Staff Name</th>
                  <th>Designation</th>
                  <th>Date</th>
                  <th>Check-in Time</th>
                  <th>GPS Distance</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${
                  data.recent_checkins && data.recent_checkins.length > 0
                    ? data.recent_checkins.map(row => `
                        <tr>
                          <td><strong>${row.emp_code}</strong></td>
                          <td>${row.full_name}</td>
                          <td>${row.designation}</td>
                          <td>${row.date}</td>
                          <td>${row.check_in_time || '-'}</td>
                          <td>${row.check_in_distance ? `${row.check_in_distance}m from shop` : '-'}</td>
                          <td><span class="badge badge-${row.status}">${row.status}</span></td>
                        </tr>
                      `).join('')
                    : `<tr><td colspan="7" class="empty-state">No attendance recorded yet today.</td></tr>`
                }
              </tbody>
            </table>
          </div>
        </div>
      `;
    } catch (err) {
      container.innerHTML = `
        <div class="content-panel" style="padding:24px;">
          <div style="color:var(--danger)">Failed to load dashboard metrics: ${err.message}</div>
          <button class="btn btn-secondary btn-sm" style="margin-top:12px;" onclick="dashboardView.mount()">Retry</button>
        </div>
      `;
    }
  }
};
