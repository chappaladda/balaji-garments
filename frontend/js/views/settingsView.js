const settingsView = {
  render() {
    return `
      <div class="content-panel">
        <div class="panel-header">
          <h3 class="panel-title">${icons.create('settings', 20)} Balaji Garments - Store & GPS Geofence Configuration</h3>
          <div class="panel-actions">
            <button class="btn btn-primary btn-sm" id="btn-save-settings">
              ${icons.create('checkCircle', 13)} Save Settings
            </button>
          </div>
        </div>

        <div style="padding:24px;">
          <!-- GPS Geofence Section -->
          <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:20px;margin-bottom:24px;">
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
              <div>
                <h4 style="font-size:15px;color:var(--navy-primary);font-weight:700;">
                  ${icons.create('radar', 16)} Shop Geofence & GPS Coordinates
                </h4>
                <p style="font-size:12px;color:var(--text-secondary);margin-top:2px;">
                  Staff can only check-in and check-out when their mobile device GPS is within this radius.
                </p>
              </div>
              <button class="btn btn-navy btn-sm" id="btn-calibrate-gps">
                ${icons.create('mapPin', 13)} Calibrate From Current Location
              </button>
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px;">
              <div class="form-group">
                <label class="form-label">Shop Latitude *</label>
                <input type="number" step="0.000001" id="set-shop-lat" class="form-input" required>
              </div>
              <div class="form-group">
                <label class="form-label">Shop Longitude *</label>
                <input type="number" step="0.000001" id="set-shop-lng" class="form-input" required>
              </div>
              <div class="form-group">
                <label class="form-label">Geofence Radius (Meters) *</label>
                <input type="number" id="set-shop-radius" class="form-input" min="10" max="5000" required>
                <span style="font-size:11px;color:var(--text-muted);">Recommended: 50m to 150m for retail stores.</span>
              </div>
            </div>
          </div>

          <!-- General Store Details Section -->
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;">
            <div class="form-group">
              <label class="form-label">Shop / Business Name *</label>
              <input type="text" id="set-shop-name" class="form-input" required>
            </div>
            <div class="form-group">
              <label class="form-label">Store Tagline / Subtitle</label>
              <input type="text" id="set-shop-tagline" class="form-input">
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Complete Store Address *</label>
            <input type="text" id="set-shop-address" class="form-input" required>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;">
            <div class="form-group">
              <label class="form-label">Contact Phone *</label>
              <input type="text" id="set-shop-phone" class="form-input" required>
            </div>
            <div class="form-group">
              <label class="form-label">Email Address</label>
              <input type="email" id="set-shop-email" class="form-input">
            </div>
            <div class="form-group">
              <label class="form-label">GSTIN / Tax Identification</label>
              <input type="text" id="set-shop-gst" class="form-input">
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
            <div class="form-group">
              <label class="form-label">Store Opening Time</label>
              <input type="time" id="set-shop-open" class="form-input">
            </div>
            <div class="form-group">
              <label class="form-label">Store Closing Time</label>
              <input type="time" id="set-shop-close" class="form-input">
            </div>
          </div>
        </div>
      </div>
    `;
  },

  async mount() {
    await this.loadSettings();

    document.getElementById('btn-save-settings').onclick = () => this.saveSettings();
    document.getElementById('btn-calibrate-gps').onclick = () => this.calibrateGps();
  },

  async loadSettings() {
    try {
      const res = await api.get('/settings');
      const s = res.data;
      if (!s) return;

      document.getElementById('set-shop-name').value = s.shop_name || 'Balaji Garments';
      document.getElementById('set-shop-tagline').value = s.tagline || '';
      document.getElementById('set-shop-address').value = s.address || '';
      document.getElementById('set-shop-phone').value = s.phone || '';
      document.getElementById('set-shop-email').value = s.email || '';
      document.getElementById('set-shop-gst').value = s.gst_number || '';
      document.getElementById('set-shop-lat').value = s.latitude || 28.6507;
      document.getElementById('set-shop-lng').value = s.longitude || 77.2334;
      document.getElementById('set-shop-radius').value = s.geofence_radius || 100;
      document.getElementById('set-shop-open').value = s.opening_time || '09:30';
      document.getElementById('set-shop-close').value = s.closing_time || '21:30';

      // Update Topbar
      const pill = document.getElementById('shop-name-pill');
      if (pill) pill.textContent = `${s.shop_name} • Active`;
    } catch (err) {
      ui.showToast(err.message, 'error');
    }
  },

  async calibrateGps() {
    try {
      ui.showToast('Acquiring current GPS location...', 'info');
      const pos = await ui.getGpsPosition();
      document.getElementById('set-shop-lat').value = pos.latitude.toFixed(6);
      document.getElementById('set-shop-lng').value = pos.longitude.toFixed(6);
      ui.showToast(`Calibrated! Lat: ${pos.latitude.toFixed(4)}, Lng: ${pos.longitude.toFixed(4)}`, 'success');
    } catch (err) {
      ui.showToast(err.message, 'warning');
    }
  },

  async saveSettings() {
    const payload = {
      shop_name: document.getElementById('set-shop-name').value.trim(),
      tagline: document.getElementById('set-shop-tagline').value.trim(),
      address: document.getElementById('set-shop-address').value.trim(),
      phone: document.getElementById('set-shop-phone').value.trim(),
      email: document.getElementById('set-shop-email').value.trim(),
      gst_number: document.getElementById('set-shop-gst').value.trim(),
      latitude: parseFloat(document.getElementById('set-shop-lat').value),
      longitude: parseFloat(document.getElementById('set-shop-lng').value),
      geofence_radius: parseInt(document.getElementById('set-shop-radius').value, 10),
      opening_time: document.getElementById('set-shop-open').value,
      closing_time: document.getElementById('set-shop-close').value
    };

    try {
      const res = await api.put('/settings', payload);
      ui.showToast('Shop configuration & Geofence updated.', 'success');
      this.loadSettings();
    } catch (err) {
      ui.showToast(err.message, 'error');
    }
  }
};
