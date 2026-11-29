const loginView = {
  countdownTimer: null,

  render() {
    return `
      <div class="login-wrapper">
        <div class="login-card">
          <!-- Logo & Header -->
          <div class="login-logo">
            <div class="login-logo-box">BG</div>
            <h2>Balaji Garments</h2>
            <div class="admin-badge-pill">
              ${icons.create('shield', 13)} Store Owner & Admin Portal
            </div>
          </div>

          <!-- Lockout Alert Banner -->
          <div id="login-lockout-banner" style="display:none;background:#fef2f2;border:1.5px solid #f87171;border-radius:12px;padding:12px;margin-bottom:16px;color:#991b1b;font-size:12.5px;line-height:1.5;">
            <div style="font-weight:700;display:flex;align-items:center;gap:6px;margin-bottom:4px;">
              <span>⛔</span> <span>Account Temporarily Blocked!</span>
            </div>
            <div>3 baar galat password daalne ki wajah se account <strong>1 minute</strong> ke liye block kiya gaya hai.</div>
            <div style="margin-top:6px;font-size:13.5px;font-weight:800;color:#dc2626;" id="login-lockout-countdown">
              Kripya 60s wait karein...
            </div>
          </div>

          <!-- Login Form -->
          <form id="login-form">
            <div class="form-group" style="margin-bottom:14px;">
              <label class="form-label" for="login-username" style="font-size:12.5px;font-weight:600;color:#1e293b;margin-bottom:6px;display:flex;align-items:center;gap:6px;">
                ${icons.create('user', 14)} <span>Admin Username</span>
              </label>
              <div class="input-with-icon">
                <span class="input-icon-left">${icons.create('user', 17)}</span>
                <input type="text" id="login-username" class="form-input login-input-control" placeholder="Enter username" required autofocus autocomplete="username">
              </div>
            </div>

            <div class="form-group" style="margin-bottom:20px;">
              <label class="form-label" for="login-password" style="font-size:12.5px;font-weight:600;color:#1e293b;margin-bottom:6px;display:flex;align-items:center;gap:6px;">
                ${icons.create('lock', 14)} <span>Admin Password</span>
              </label>
              <div class="input-with-icon">
                <span class="input-icon-left">${icons.create('lock', 17)}</span>
                <input type="password" id="login-password" class="form-input login-input-control" placeholder="••••••••" required autocomplete="current-password">
                <button type="button" id="btn-toggle-password" class="input-icon-right-btn" title="Toggle password visibility" aria-label="Toggle password visibility">
                  ${icons.create('eye', 17)}
                </button>
              </div>
            </div>

            <button type="submit" class="btn btn-navy btn-admin-login" id="btn-login-submit">
              <span>Sign In to Admin Portal</span>
              ${icons.create('arrowRight', 16)}
            </button>
          </form>

          <!-- Security note -->
          <div class="login-security-tag">
            ${icons.create('shield', 13)} 256-Bit SSL Secured • Admin Authorized Only
          </div>

          <!-- Staff Portal Link Box -->
          <div class="staff-redirect-card">
            <div class="staff-redirect-text">
              <span class="staff-redirect-title">Staff Member Ho?</span>
              <span class="staff-redirect-sub">Attendance & Salary Portal</span>
            </div>
            <a href="/staff.html" class="staff-redirect-btn">
              ${icons.create('smartphone', 14)} Open Staff App &rarr;
            </a>
          </div>
        </div>
      </div>
    `;
  },

  mount() {
    const form = document.getElementById('login-form');
    const toggleBtn = document.getElementById('btn-toggle-password');
    const pwdInput = document.getElementById('login-password');

    // Password Show/Hide Toggle
    if (toggleBtn && pwdInput) {
      let isVisible = false;
      toggleBtn.onclick = () => {
        isVisible = !isVisible;
        pwdInput.type = isVisible ? 'text' : 'password';
        toggleBtn.innerHTML = isVisible ? icons.create('eyeOff', 17) : icons.create('eye', 17);
      };
    }

    if (!form) return;

    form.onsubmit = async (e) => {
      e.preventDefault();
      const username = document.getElementById('login-username').value.trim();
      const password = document.getElementById('login-password').value;
      const btn = document.getElementById('btn-login-submit');

      btn.disabled = true;
      btn.innerHTML = `<span>Verifying Credentials...</span>`;

      try {
        // Enforce: Admin portal requires portal: 'admin'
        const res = await api.post('/auth/login', { username, password, portal: 'admin' });
        api.setToken(res.token);
        api.setUser(res.user);
        appState.currentUser = res.user;
        ui.showToast(`Welcome back, ${res.user.full_name}!`, 'success');
        
        window.location.hash = '#dashboard';
      } catch (err) {
        if (err.data && err.data.locked) {
          loginView.startLockoutTimer(err.data.secondsLeft || 60);
        } else if (err.message && (err.message.includes('blocked for 1 minute') || err.message.includes('locked for 1 minute'))) {
          loginView.startLockoutTimer(60);
        }
        ui.showToast(err.message, 'error');
      } finally {
        if (!document.getElementById('login-lockout-banner') || document.getElementById('login-lockout-banner').style.display === 'none') {
          btn.disabled = false;
          btn.innerHTML = `<span>Sign In to Admin Portal</span> ${icons.create('arrowRight', 16)}`;
        }
      }
    };
  },

  startLockoutTimer(seconds) {
    if (this.countdownTimer) clearInterval(this.countdownTimer);

    const banner = document.getElementById('login-lockout-banner');
    const countdownEl = document.getElementById('login-lockout-countdown');
    const btn = document.getElementById('btn-login-submit');
    const userInp = document.getElementById('login-username');
    const pwdInp = document.getElementById('login-password');

    if (banner) banner.style.display = 'block';
    if (userInp) userInp.disabled = true;
    if (pwdInp) pwdInp.disabled = true;
    if (btn) btn.disabled = true;

    let remaining = seconds;

    const tick = () => {
      if (remaining <= 0) {
        clearInterval(loginView.countdownTimer);
        loginView.countdownTimer = null;
        if (banner) banner.style.display = 'none';
        if (userInp) userInp.disabled = false;
        if (pwdInp) {
          pwdInp.disabled = false;
          pwdInp.value = '';
          pwdInp.focus();
        }
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = `<span>Sign In to Admin Portal</span> ${icons.create('arrowRight', 16)}`;
        }
        ui.showToast('✓ 1 minute completed. You can try entering password now.', 'info');
      } else {
        if (countdownEl) countdownEl.textContent = `Kripya ${remaining}s wait karein (Remaining: ${remaining}s)...`;
        if (btn) btn.innerHTML = `<span>Blocked (${remaining}s remaining)</span>`;
        remaining -= 1;
      }
    };

    tick();
    this.countdownTimer = setInterval(tick, 1000);
  }
};
