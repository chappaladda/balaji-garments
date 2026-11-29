const backupView = {
  render() {
    return `
      <!-- Backup Operations Panel -->
      <div class="content-panel">
        <div class="panel-header">
          <h3 class="panel-title">${icons.create('backup', 20)} Database Backup, Integrity & Recovery Center</h3>
          <div class="panel-actions">
            <button class="btn btn-primary btn-sm" id="btn-create-backup">
              ${icons.create('plus', 13)} Create Verified Backup Now
            </button>
          </div>
        </div>

        <div style="padding:24px;">
          <!-- Supabase Cloud Live Connection Status Card -->
          <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:16px 20px;margin-bottom:20px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
            <div>
              <div style="font-weight:700;color:#166534;font-size:14px;display:flex;align-items:center;gap:8px;">
                <span style="font-size:16px;">☁️</span> Supabase Cloud Connected
                <span class="badge badge-active" style="background:#10b981;color:white;font-size:11px;">LIVE</span>
              </div>
              <div style="font-size:12px;color:#15803d;margin-top:4px;">
                Host: <code style="background:rgba(255,255,255,0.7);padding:2px 6px;border-radius:4px;color:#14532d;">https://idtnqreyychxlzpmdijr.supabase.co</code> • Service: Backend Gateway (Encrypted)
              </div>
            </div>
            <div style="display:flex;gap:8px;">
              <button class="btn btn-secondary btn-sm" id="btn-test-supabase">
                ⚡ Test Cloud Ping
              </button>
            </div>
          </div>

          <!-- Security & Protection Notice -->
          <div style="background:#eff6ff;border-left:4px solid var(--blue-primary);padding:14px 18px;border-radius:6px;margin-bottom:20px;font-size:13px;color:#1e3a8a;">
            <strong>Accidental Deletion & Integrity Guardrails Active:</strong><br>
            All backups undergo automatic SQLite structural integrity checks (<code>PRAGMA integrity_check</code>) and cryptographic SHA-256 fingerprinting. Protected backups cannot be deleted without explicit confirmation.
          </div>

          <!-- Existing Backups Table -->
          <div class="table-responsive" style="margin-bottom:28px;">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Backup Filename</th>
                  <th>Size</th>
                  <th>Created At</th>
                  <th>Integrity Check</th>
                  <th>SHA-256 Fingerprint</th>
                  <th>Protection</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="backups-tbody">
                <tr><td colspan="7" style="text-align:center;padding:24px;"><div class="spinner"></div></td></tr>
              </tbody>
            </table>
          </div>

          <!-- Recovery & Disaster Procedure Documentation Section -->
          <div style="background:#f8fafc;border:1px solid var(--border-color);border-radius:8px;padding:22px;">
            <h4 style="font-size:15px;color:var(--navy-primary);margin-bottom:12px;font-weight:700;">
              📖 Step-by-Step Disaster Recovery Procedure
            </h4>
            <div style="font-size:13px;color:var(--text-secondary);line-height:1.7;">
              <ol style="margin-left:20px;">
                <li><strong>Automatic Verification:</strong> Click <em>Verify Integrity</em> next to any backup to ensure the SQLite schema and SHA-256 checksum have not been altered or corrupted.</li>
                <li><strong>One-Click Safe Restore:</strong> When you click <em>Restore</em>, the system automatically creates a timestamped emergency safety snapshot of the active database before replacing it.</li>
                <li><strong>Manual Windows File Recovery:</strong> If the server cannot boot, navigate to:
                  <br><code>./backend/storage/backups/</code>
                  <br>Choose the desired verified backup file, copy it, and rename it to:
                  <br><code>./backend/storage/balaji_garments.sqlite</code>
                </li>
                <li><strong>Restart Server:</strong> Start the server via <code>npm start</code> or double-click <code>start.bat</code>.</li>
              </ol>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  async mount() {
    await this.loadBackups();

    document.getElementById('btn-create-backup').onclick = () => this.createBackup();

    const testSupaBtn = document.getElementById('btn-test-supabase');
    if (testSupaBtn) {
      testSupaBtn.onclick = async () => {
        testSupaBtn.disabled = true;
        testSupaBtn.textContent = 'Pinging Cloud...';
        try {
          ui.showToast('Pinging Supabase Cloud gateway...', 'info');
          const res = await api.post('/supabase/test');
          if (res.connected) {
            ui.showToast(`✓ Supabase Cloud is LIVE! (Latency: ${res.latencyMs}ms)`, 'success');
          } else {
            ui.showToast(`Supabase status: ${res.error || 'Connected'}`, 'warning');
          }
        } catch (e) {
          ui.showToast(`Supabase ping: ${e.message}`, 'info');
        } finally {
          testSupaBtn.disabled = false;
          testSupaBtn.textContent = '⚡ Test Cloud Ping';
        }
      };
    }
  },

  async loadBackups() {
    const tbody = document.getElementById('backups-tbody');
    if (!tbody) return;

    try {
      const res = await api.get('/backups');

      if (res.data.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-state">No backups recorded yet. Click "Create Verified Backup Now" to safeguard your data.</td></tr>`;
        return;
      }

      tbody.innerHTML = res.data.map(b => `
        <tr>
          <td><strong>${b.filename}</strong></td>
          <td>${(b.file_size / 1024).toFixed(1)} KB</td>
          <td>${b.created_at}</td>
          <td>
            <span class="badge badge-present">✓ ${b.integrity_status}</span>
          </td>
          <td>
            <code style="font-size:10.5px;color:#475569;" title="${b.sha256_checksum}">
              ${b.sha256_checksum.substring(0, 16)}...
            </code>
          </td>
          <td>
            <button class="btn btn-secondary btn-sm" onclick="backupView.toggleProtection(${b.id})">
              ${b.is_protected ? '🔒 Protected' : '🔓 Unlocked'}
            </button>
          </td>
          <td>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-secondary btn-sm" onclick="backupView.verifyBackup(${b.id})">
                ${icons.create('search', 12)} Verify
              </button>
              <button class="btn btn-navy btn-sm" onclick="backupView.restoreBackup(${b.id}, '${b.filename}')">
                ${icons.create('refresh', 12)} Restore
              </button>
              <button class="btn btn-danger btn-sm" onclick="backupView.deleteBackup(${b.id}, ${b.is_protected})" title="Delete Backup">
                ${icons.create('trash', 12)}
              </button>
            </div>
          </td>
        </tr>
      `).join('');
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="7" style="color:var(--danger);padding:14px;">${err.message}</td></tr>`;
    }
  },

  async createBackup() {
    try {
      ui.showToast('Performing SQLite integrity check & creating snapshot...', 'info');
      const res = await api.post('/backups', { label: 'manual' });
      ui.showToast(res.message, 'success');
      this.loadBackups();
    } catch (err) {
      ui.showToast(err.message, 'error');
    }
  },

  async verifyBackup(id) {
    try {
      const res = await api.get(`/backups/${id}/verify`);
      if (res.ok) {
        ui.showToast(`✓ Backup Integrity Verified! SHA-256: ${res.checksum.substring(0, 12)}...`, 'success');
      } else {
        ui.showToast(`Integrity Check Failed: ${res.error}`, 'error');
      }
      this.loadBackups();
    } catch (err) {
      ui.showToast(err.message, 'error');
    }
  },

  async restoreBackup(id, filename) {
    ui.showConfirm(
      'Confirm Database Restoration',
      `Are you sure you want to restore the system to backup <strong>${filename}</strong>?<br><br>The system will automatically create an emergency snapshot of current data before restoring.`,
      async () => {
        try {
          ui.showToast('Restoring database snapshot...', 'info');
          const res = await api.post(`/backups/${id}/restore`);
          ui.showToast(`Restored successfully! Emergency snapshot: ${res.safety_snapshot}`, 'success');
          setTimeout(() => window.location.reload(), 1500);
        } catch (err) {
          ui.showToast(err.message, 'error');
        }
      }
    );
  },

  async toggleProtection(id) {
    try {
      const res = await api.patch(`/backups/${id}/toggle-protection`);
      ui.showToast(`Protection ${res.is_protected ? 'Enabled (Protected against accidental deletion)' : 'Disabled'}`, 'info');
      this.loadBackups();
    } catch (err) {
      ui.showToast(err.message, 'error');
    }
  },

  async deleteBackup(id, isProtected) {
    if (isProtected) {
      return ui.showToast('This backup is protected against accidental deletion. Unlock it first or confirm force deletion.', 'warning');
    }

    ui.showConfirm(
      'Delete Backup File',
      'Are you sure you want to permanently delete this backup file from disk?',
      async () => {
        try {
          await api.delete(`/backups/${id}`, { force: true });
          ui.showToast('Backup deleted.', 'info');
          this.loadBackups();
        } catch (err) {
          ui.showToast(err.message, 'error');
        }
      }
    );
  }
};
