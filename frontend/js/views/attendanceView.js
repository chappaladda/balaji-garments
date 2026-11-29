const attendanceView = {
  render() {
    return `
      <!-- Kiosk Mode / Check-In Action Section -->
      <div class="content-panel" style="border:2px solid var(--navy-accent);">
        <div class="panel-header" style="background:#f1f5f9;">
          <h3 class="panel-title">${icons.create('mapPin', 20)} Staff Attendance Kiosk (GPS & Selfie Verified)</h3>
          <span style="font-size:12px;color:var(--text-muted);">
            Geofence Enforcement: Active (<span id="kiosk-shop-radius">100</span>m radius)
          </span>
        </div>

        <div style="padding:24px;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;" id="kiosk-grid">
            <!-- Left Column: Form & GPS Status -->
            <div>
              <div class="form-group">
                <label class="form-label">Select Staff Member *</label>
                <select id="kiosk-emp-select" class="form-select">
                  <option value="">-- Choose Employee --</option>
                </select>
              </div>

              <!-- Live GPS Status Box -->
              <div style="background:#f8fafc;border:1px solid var(--border-color);border-radius:8px;padding:14px;margin-bottom:16px;">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
                  <strong style="font-size:13px;color:var(--navy-primary);">${icons.create('radar', 16)} Device GPS Status</strong>
                  <button class="btn btn-secondary btn-sm" id="btn-detect-gps">
                    ${icons.create('mapPin', 12)} Acquire GPS
                  </button>
                </div>
                <div id="gps-status-text" style="font-size:12px;color:var(--text-secondary);">
                  Click "Acquire GPS" to fetch real device coordinates.
                </div>
                <div style="margin-top:6px;font-size:11px;color:var(--text-muted);display:flex;gap:12px;">
                  <span>Lat: <code id="disp-lat">-</code></span>
                  <span>Lng: <code id="disp-lng">-</code></span>
                  <span>Dist: <code id="disp-dist" style="font-weight:700;">-</code></span>
                </div>
              </div>

              <!-- Remarks (Optional) -->
              <div class="form-group">
                <label class="form-label">Remarks / Note (Optional)</label>
                <input type="text" id="kiosk-remarks" class="form-input" placeholder="e.g. Opening store, inventory shift">
              </div>

              <!-- Action Buttons -->
              <div style="display:flex;gap:12px;margin-top:20px;">
                <button class="btn btn-success" style="flex:1;padding:12px;" id="btn-kiosk-checkin">
                  ${icons.create('checkCircle', 16)} Check In
                </button>
                <button class="btn btn-navy" style="flex:1;padding:12px;" id="btn-kiosk-checkout">
                  ${icons.create('clock', 16)} Check Out
                </button>
              </div>
            </div>

            <!-- Right Column: Live Camera Selfie Capture -->
            <div style="display:flex;flex-direction:column;align-items:center;">
              <div style="width:100%;max-width:320px;height:240px;background:#091a2f;border-radius:8px;overflow:hidden;position:relative;display:flex;align-items:center;justify-content:center;box-shadow:var(--shadow-md);">
                <video id="kiosk-camera-stream" autoplay playsinline style="width:100%;height:100%;object-fit:cover;"></video>
                <div id="camera-placeholder" style="position:absolute;color:#94a3b8;font-size:13px;text-align:center;padding:12px;">
                  ${icons.create('camera', 24)}<br>Camera Inactive<br>
                  <button class="btn btn-secondary btn-sm" style="margin-top:8px;" id="btn-start-camera">Enable Camera</button>
                </div>
                <img id="kiosk-selfie-preview" style="display:none;width:100%;height:100%;object-fit:cover;position:absolute;">
              </div>
              <div style="display:flex;gap:10px;margin-top:10px;">
                <button class="btn btn-secondary btn-sm" id="btn-snap-photo">
                  ${icons.create('camera', 13)} Snap Selfie
                </button>
                <button class="btn btn-secondary btn-sm" id="btn-retake-photo" style="display:none;">
                  ${icons.create('refresh', 13)} Retake
                </button>
              </div>
              <span style="font-size:11px;color:var(--text-muted);margin-top:6px;">Selfie image is attached to attendance record for identity verification</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Today's Attendance Log Panel -->
      <div class="content-panel">
        <div class="panel-header">
          <h3 class="panel-title">${icons.create('table', 18)} Today's Staff Attendance Sheet</h3>
          <div class="panel-actions">
            <button class="btn btn-secondary btn-sm" id="btn-manual-attendance">
              ${icons.create('edit', 13)} Manual Entry (Owner)
            </button>
            <button class="btn btn-secondary btn-sm" onclick="attendanceView.loadTodayAttendance()">
              ${icons.create('refresh', 13)} Refresh Sheet
            </button>
          </div>
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Emp Code</th>
                <th>Staff Name</th>
                <th>Department</th>
                <th>Check In</th>
                <th>Check Out</th>
                <th>Distance</th>
                <th>Work Hours</th>
                <th>Status</th>
                <th>Verification</th>
              </tr>
            </thead>
            <tbody id="today-attendance-tbody">
              <tr><td colspan="9" style="text-align:center;padding:24px;"><div class="spinner"></div></td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  currentLat: null,
  currentLng: null,
  capturedSelfieBase64: null,

  async mount() {
    this.currentLat = null;
    this.currentLng = null;
    this.capturedSelfieBase64 = null;

    await this.populateEmployeesDropdown();
    await this.loadTodayAttendance();
    await this.loadShopGeofenceDetails();

    // Event listeners
    document.getElementById('btn-detect-gps').onclick = () => this.detectGps();
    document.getElementById('btn-start-camera').onclick = () => this.startCamera();
    document.getElementById('btn-snap-photo').onclick = () => this.snapPhoto();
    document.getElementById('btn-retake-photo').onclick = () => this.retakePhoto();
    document.getElementById('btn-kiosk-checkin').onclick = () => this.submitAttendance('checkin');
    document.getElementById('btn-kiosk-checkout').onclick = () => this.submitAttendance('checkout');
    document.getElementById('btn-manual-attendance').onclick = () => this.openManualAttendanceModal();

    // Auto trigger GPS detection on mount
    this.detectGps();
  },

  async loadShopGeofenceDetails() {
    try {
      const res = await api.get('/settings');
      if (res.data) {
        appState.shopSettings = res.data;
        const radiusEl = document.getElementById('kiosk-shop-radius');
        if (radiusEl) radiusEl.textContent = res.data.geofence_radius;
      }
    } catch (e) {}
  },

  async populateEmployeesDropdown() {
    try {
      const res = await api.get('/employees', { status: 'active' });
      const select = document.getElementById('kiosk-emp-select');
      if (!select) return;
      select.innerHTML = '<option value="">-- Choose Employee --</option>' +
        res.data.map(e => `<option value="${e.id}">${e.emp_code} - ${e.full_name} (${e.designation})</option>`).join('');
    } catch (err) {
      console.error(err);
    }
  },

  async detectGps() {
    const statusText = document.getElementById('gps-status-text');
    if (statusText) statusText.innerHTML = '<em>Detecting GPS coordinates via satellite/network...</em>';

    try {
      const pos = await ui.getGpsPosition();
      this.currentLat = pos.latitude;
      this.currentLng = pos.longitude;
      this.updateGpsDisplay(pos.latitude, pos.longitude);
      ui.showToast('GPS coordinates acquired.', 'success');
    } catch (err) {
      // In development or local PC testing, fallback option to shop coordinates
      if (statusText) {
        statusText.innerHTML = `
          <span style="color:var(--danger)">${err.message}</span><br>
          <button class="btn btn-secondary btn-sm" style="margin-top:6px;" id="btn-use-shop-gps">
            Use Verified Shop Location (Testing Mode)
          </button>
        `;
        document.getElementById('btn-use-shop-gps').onclick = () => {
          const shopLat = (appState.shopSettings && appState.shopSettings.latitude) || 28.6507;
          const shopLng = (appState.shopSettings && appState.shopSettings.longitude) || 77.2334;
          this.currentLat = shopLat;
          this.currentLng = shopLng;
          this.updateGpsDisplay(shopLat, shopLng, 'Shop Coords (Simulated 0m)');
          ui.showToast('Simulated shop coordinates applied.', 'info');
        };
      }
    }
  },

  updateGpsDisplay(lat, lng, customDistText = null) {
    document.getElementById('disp-lat').textContent = lat.toFixed(5);
    document.getElementById('disp-lng').textContent = lng.toFixed(5);

    let distText = customDistText;
    if (!distText && appState.shopSettings) {
      const dist = this.calcDistance(appState.shopSettings.latitude, appState.shopSettings.longitude, lat, lng);
      distText = `${dist}m from shop`;
    }

    document.getElementById('disp-dist').textContent = distText || 'Within range';
    document.getElementById('gps-status-text').innerHTML = `<span style="color:var(--success)">✓ GPS Locked (${lat.toFixed(4)}, ${lng.toFixed(4)})</span>`;
  },

  calcDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3;
    const toRad = deg => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  },

  async startCamera() {
    const ok = await ui.startCamera('kiosk-camera-stream');
    if (ok) {
      document.getElementById('camera-placeholder').style.display = 'none';
    } else {
      ui.showToast('Camera access denied or unavailable.', 'warning');
    }
  },

  snapPhoto() {
    const base64 = ui.captureSelfie('kiosk-camera-stream');
    if (base64) {
      this.capturedSelfieBase64 = base64;
      const preview = document.getElementById('kiosk-selfie-preview');
      preview.src = base64;
      preview.style.display = 'block';
      document.getElementById('btn-retake-photo').style.display = 'inline-block';
      ui.showToast('Selfie captured.', 'success');
    } else {
      ui.showToast('Please enable the camera first.', 'warning');
    }
  },

  retakePhoto() {
    this.capturedSelfieBase64 = null;
    document.getElementById('kiosk-selfie-preview').style.display = 'none';
    document.getElementById('btn-retake-photo').style.display = 'none';
  },

  async submitAttendance(type) {
    const empId = document.getElementById('kiosk-emp-select').value;
    const remarks = document.getElementById('kiosk-remarks').value.trim();

    if (!empId) {
      return ui.showToast('Please select a staff member.', 'warning');
    }

    if (this.currentLat === null || this.currentLng === null) {
      return ui.showToast('GPS position is required. Please click "Acquire GPS".', 'warning');
    }

    const payload = {
      employee_id: parseInt(empId, 10),
      latitude: this.currentLat,
      longitude: this.currentLng,
      selfie_base64: this.capturedSelfieBase64,
      remarks: remarks || (type === 'checkin' ? 'Kiosk Check-in' : 'Kiosk Check-out')
    };

    try {
      const endpoint = type === 'checkin' ? '/attendance/check-in' : '/attendance/check-out';
      const res = await api.post(endpoint, payload);
      ui.showToast(
        type === 'checkin'
          ? `✓ Check-in Verified for ${res.employee_name} at ${res.check_in_time}`
          : `✓ Check-out Recorded for ${res.employee_name} (${res.work_hours} hrs worked)`,
        'success'
      );
      this.retakePhoto();
      document.getElementById('kiosk-remarks').value = '';
      this.loadTodayAttendance();
    } catch (err) {
      ui.showToast(err.message, 'error');
    }
  },

  async loadTodayAttendance() {
    const tbody = document.getElementById('today-attendance-tbody');
    if (!tbody) return;

    try {
      const res = await api.get('/attendance/today');
      appState.todayAttendance = res.data;

      if (res.data.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" class="empty-state">No staff members enrolled.</td></tr>`;
        return;
      }

      tbody.innerHTML = res.data.map(row => `
        <tr>
          <td><strong>${row.emp_code}</strong></td>
          <td>
            <div style="font-weight:600;color:var(--navy-primary);">${row.full_name}</div>
            <div style="font-size:11px;color:var(--text-muted);">${row.designation}</div>
          </td>
          <td>${row.department || '-'}</td>
          <td>${row.check_in_time ? `<strong>${row.check_in_time}</strong>` : '-'}</td>
          <td>${row.check_out_time ? `<strong>${row.check_out_time}</strong>` : '-'}</td>
          <td>${row.check_in_distance ? `${row.check_in_distance}m` : '-'}</td>
          <td>${row.work_hours > 0 ? `${row.work_hours} hrs` : '-'}</td>
          <td><span class="badge badge-${row.status}">${row.status}</span></td>
          <td>
            ${row.check_in_selfie ? `<a href="${row.check_in_selfie}" target="_blank" style="font-size:12px;color:var(--blue-primary);text-decoration:none;">🖼️ View Selfie</a>` : '<span style="color:var(--text-muted);font-size:11px;">No photo</span>'}
          </td>
        </tr>
      `).join('');
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="9" style="color:var(--danger);padding:20px;text-align:center;">${err.message}</td></tr>`;
    }
  },

  openManualAttendanceModal() {
    const bodyHtml = `
      <form id="manual-att-form">
        <div class="form-group">
          <label class="form-label">Employee *</label>
          <select id="man-emp-id" class="form-select">
            ${appState.todayAttendance.map(e => `<option value="${e.employee_id}">${e.emp_code} - ${e.full_name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Date *</label>
          <input type="date" id="man-date" class="form-input" value="${new Date().toISOString().split('T')[0]}">
        </div>
        <div class="form-group">
          <label class="form-label">Attendance Status *</label>
          <select id="man-status" class="form-select">
            <option value="present">Present (Full Day)</option>
            <option value="half_day">Half Day</option>
            <option value="late">Late Arrival</option>
            <option value="absent">Absent</option>
          </select>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          <div class="form-group">
            <label class="form-label">Check In Time</label>
            <input type="time" id="man-in-time" class="form-input" value="09:30">
          </div>
          <div class="form-group">
            <label class="form-label">Check Out Time</label>
            <input type="time" id="man-out-time" class="form-input" value="20:30">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Work Hours</label>
          <input type="number" step="0.5" id="man-hours" class="form-input" value="11.0">
        </div>
        <div class="form-group">
          <label class="form-label">Remarks</label>
          <input type="text" id="man-remarks" class="form-input" placeholder="Approved by Store Owner">
        </div>
      </form>
    `;

    ui.openModal(
      'Manual Attendance Record Override',
      bodyHtml,
      `
        <button class="btn btn-secondary" onclick="ui.closeModal()">Cancel</button>
        <button class="btn btn-navy" id="btn-save-manual-att">Save Attendance</button>
      `
    );

    document.getElementById('btn-save-manual-att').onclick = async () => {
      const employee_id = parseInt(document.getElementById('man-emp-id').value, 10);
      const date = document.getElementById('man-date').value;
      const status = document.getElementById('man-status').value;
      const check_in_time = document.getElementById('man-in-time').value;
      const check_out_time = document.getElementById('man-out-time').value;
      const work_hours = parseFloat(document.getElementById('man-hours').value || 0);
      const remarks = document.getElementById('man-remarks').value;

      try {
        await api.post('/attendance/manual', {
          employee_id, date, status, check_in_time, check_out_time, work_hours, remarks
        });
        ui.showToast('Manual attendance recorded.', 'success');
        ui.closeModal();
        this.loadTodayAttendance();
      } catch (err) {
        ui.showToast(err.message, 'error');
      }
    };
  }
};
