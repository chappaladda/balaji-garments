// Application Entrypoint & Dynamic Role-Based Router
const app = {
  views: {
    login: loginView,
    dashboard: dashboardView,
    employees: employeeView,
    users: usersView,
    'employee-portal': employeePortalView,
    attendance: attendanceView,
    salary: salaryView,
    reports: reportsView,
    backup: backupView,
    settings: settingsView
  },

  viewTitles: {
    dashboard: 'Dashboard Overview',
    employees: 'Staff & Employee Directory',
    users: 'User Accounts & Password Management',
    'employee-portal': 'Staff Self-Service Portal',
    attendance: 'GPS Attendance Terminal & Kiosk',
    salary: 'Payroll & Salary Management',
    reports: 'Business Reports & CSV Exports',
    backup: 'Database Backups & Disaster Recovery',
    settings: 'Shop Information & GPS Geofence'
  },

  init() {
    appState.init();
    this.renderRoleNavigation();
    this.bindEvents();

    window.addEventListener('hashchange', () => this.handleRoute());
    this.handleRoute();
  },

  renderRoleNavigation() {
    const isStaff = appState.currentUser && appState.currentUser.role === 'staff';
    const sidebarNav = document.querySelector('.sidebar-nav');
    const bottomNav = document.getElementById('bottom-nav');

    if (!sidebarNav) return;

    if (isStaff) {
      // Strictly Employee Navigation (No financial stats, no other staff salaries, no backups/settings)
      sidebarNav.innerHTML = `
        <div style="padding:10px 14px;font-size:11px;font-weight:700;color:#38bdf8;text-transform:uppercase;letter-spacing:1px;">
          Employee Portal
        </div>
        <a class="nav-item active" data-view="employee-portal">
          <span class="nav-icon">${typeof icons !== 'undefined' ? icons.create('smartphone', 18) : ''}</span>
          <span>My Profile & Pay</span>
        </a>
        <a class="nav-item" data-view="attendance">
          <span class="nav-icon">${typeof icons !== 'undefined' ? icons.create('mapPin', 18) : ''}</span>
          <span>GPS Attendance Punch</span>
        </a>
      `;

      if (bottomNav) {
        bottomNav.innerHTML = `
          <button class="bottom-nav-item active" data-view="employee-portal">
            <span class="bottom-nav-icon">${typeof icons !== 'undefined' ? icons.create('smartphone', 20) : ''}</span>
            <span class="bottom-nav-label">My Profile</span>
          </button>
          <button class="bottom-nav-item bottom-nav-kiosk" data-view="attendance">
            <div class="bottom-kiosk-pill">
              <span class="bottom-nav-icon">${typeof icons !== 'undefined' ? icons.create('mapPin', 22) : ''}</span>
            </div>
            <span class="bottom-nav-label">GPS Punch</span>
          </button>
          <button class="bottom-nav-item" id="bottom-staff-logout">
            <span class="bottom-nav-icon">${typeof icons !== 'undefined' ? icons.create('logOut', 20) : ''}</span>
            <span class="bottom-nav-label">Sign Out</span>
          </button>
        `;
        document.getElementById('bottom-staff-logout')?.addEventListener('click', () => this.logout());
      }
    } else {
      // Full Admin / Owner Navigation
      sidebarNav.innerHTML = `
        <div style="padding:10px 14px;font-size:11px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;">
          Store Administration
        </div>
        <a class="nav-item active" data-view="dashboard">
          <span class="nav-icon">${typeof icons !== 'undefined' ? icons.create('dashboard', 18) : ''}</span>
          <span>Dashboard</span>
        </a>
        <a class="nav-item" data-view="employees">
          <span class="nav-icon">${typeof icons !== 'undefined' ? icons.create('users', 18) : ''}</span>
          <span>Staff & Employees</span>
        </a>
        <a class="nav-item" data-view="users">
          <span class="nav-icon">${typeof icons !== 'undefined' ? icons.create('key', 18) : ''}</span>
          <span>User IDs & Passwords</span>
        </a>
        <a class="nav-item" data-view="attendance">
          <span class="nav-icon">${typeof icons !== 'undefined' ? icons.create('mapPin', 18) : ''}</span>
          <span>Store GPS Attendance</span>
        </a>
        <a class="nav-item" data-view="salary">
          <span class="nav-icon">${typeof icons !== 'undefined' ? icons.create('wallet', 18) : ''}</span>
          <span>Payroll & Salary Slips</span>
        </a>
        <a class="nav-item" data-view="reports">
          <span class="nav-icon">${typeof icons !== 'undefined' ? icons.create('reports', 18) : ''}</span>
          <span>Reports & CSV Export</span>
        </a>
        <a class="nav-item" data-view="backup">
          <span class="nav-icon">${typeof icons !== 'undefined' ? icons.create('backup', 18) : ''}</span>
          <span>Backup & Restore</span>
        </a>
        <a class="nav-item" data-view="settings">
          <span class="nav-icon">${typeof icons !== 'undefined' ? icons.create('settings', 18) : ''}</span>
          <span>Shop & Geofence GPS</span>
        </a>
        <div style="padding:12px 14px 4px;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:1px;">
          Staff Preview
        </div>
        <a class="nav-item" data-view="employee-portal">
          <span class="nav-icon">${typeof icons !== 'undefined' ? icons.create('smartphone', 18) : ''}</span>
          <span>Staff Portal Kiosk</span>
        </a>
      `;

      if (bottomNav) {
        bottomNav.innerHTML = `
          <button class="bottom-nav-item active" data-view="dashboard">
            <span class="bottom-nav-icon">${typeof icons !== 'undefined' ? icons.create('dashboard', 20) : ''}</span>
            <span class="bottom-nav-label">Dashboard</span>
          </button>
          <button class="bottom-nav-item" data-view="employees">
            <span class="bottom-nav-icon">${typeof icons !== 'undefined' ? icons.create('users', 20) : ''}</span>
            <span class="bottom-nav-label">Staff</span>
          </button>
          <button class="bottom-nav-item bottom-nav-kiosk" data-view="attendance">
            <div class="bottom-kiosk-pill">
              <span class="bottom-nav-icon">${typeof icons !== 'undefined' ? icons.create('mapPin', 22) : ''}</span>
            </div>
            <span class="bottom-nav-label">Kiosk</span>
          </button>
          <button class="bottom-nav-item" data-view="salary">
            <span class="bottom-nav-icon">${typeof icons !== 'undefined' ? icons.create('wallet', 20) : ''}</span>
            <span class="bottom-nav-label">Payroll</span>
          </button>
          <button class="bottom-nav-item" id="bottom-nav-menu">
            <span class="bottom-nav-icon"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/></svg></span>
            <span class="bottom-nav-label">More</span>
          </button>
        `;
        document.getElementById('bottom-nav-menu')?.addEventListener('click', () => {
          document.getElementById('app-sidebar')?.classList.add('mobile-open');
          document.getElementById('sidebar-backdrop')?.classList.add('active');
        });
      }
    }

    // Re-bind click events on newly rendered links
    document.querySelectorAll('.sidebar-nav .nav-item, .bottom-nav-item[data-view]').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetView = link.getAttribute('data-view');
        window.location.hash = `#${targetView}`;
        this.closeMobileMenu();
      });
    });
  },

  bindEvents() {
    // Mobile Hamburger
    const openMenu = () => {
      document.getElementById('app-sidebar')?.classList.add('mobile-open');
      document.getElementById('sidebar-backdrop')?.classList.add('active');
    };

    const menuBtn = document.getElementById('mobile-menu-toggle');
    if (menuBtn) menuBtn.onclick = openMenu;

    // Sidebar Close Button & Backdrop Click
    const closeBtn = document.getElementById('sidebar-close-btn');
    if (closeBtn) closeBtn.onclick = () => this.closeMobileMenu();

    const backdrop = document.getElementById('sidebar-backdrop');
    if (backdrop) backdrop.onclick = () => this.closeMobileMenu();

    // Quick Checkin Button
    const quickBtn = document.getElementById('btn-quick-checkin');
    if (quickBtn) {
      quickBtn.onclick = () => {
        window.location.hash = '#attendance';
      };
    }

    // Logout Button
    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) {
      logoutBtn.onclick = () => this.logout();
    }
  },

  logout() {
    api.setToken(null);
    api.setUser(null);
    appState.currentUser = null;
    ui.showToast('You have been signed out.', 'info');
    window.location.hash = '#login';
  },

  closeMobileMenu() {
    document.getElementById('app-sidebar')?.classList.remove('mobile-open');
    document.getElementById('sidebar-backdrop')?.classList.remove('active');
  },

  async handleRoute() {
    let hash = window.location.hash.replace('#', '').trim();

    // Auth Guard
    if (!appState.isAuthenticated() && hash !== 'login') {
      window.location.hash = '#login';
      return;
    }

    const isStaff = appState.currentUser && appState.currentUser.role === 'staff';

    // If logged in and at #login, redirect based on role
    if (appState.isAuthenticated() && hash === 'login') {
      window.location.hash = isStaff ? '#employee-portal' : '#dashboard';
      return;
    }

    // Default route based on role
    if (!hash) {
      hash = isStaff ? 'employee-portal' : 'dashboard';
    }

    // STRICT ACCESS CONTROL: Staff cannot access admin views!
    const adminViews = ['dashboard', 'employees', 'users', 'salary', 'reports', 'backup', 'settings'];
    if (isStaff && adminViews.includes(hash)) {
      ui.showToast('Access Restricted: Admin module cannot be accessed from Staff account.', 'warning');
      window.location.hash = '#employee-portal';
      return;
    }

    const mainContainer = document.getElementById('main-content');
    const sidebar = document.getElementById('app-sidebar');
    const topbar = document.querySelector('.topbar');
    const bottomNav = document.getElementById('bottom-nav');

    if (hash === 'login') {
      if (sidebar) sidebar.style.display = 'none';
      if (topbar) topbar.style.display = 'none';
      if (bottomNav) bottomNav.style.display = 'none';
      if (mainContainer) mainContainer.style.padding = '0';
      mainContainer.innerHTML = this.views.login.render();
      this.views.login.mount();
      return;
    }

    if (mainContainer) mainContainer.style.padding = '';

    // Ensure role-tailored navigation is displayed
    this.renderRoleNavigation();

    // Normal Authenticated View
    if (sidebar) sidebar.style.display = '';
    if (topbar) topbar.style.display = 'flex';
    if (bottomNav) bottomNav.style.display = '';

    // Update User Profile in Sidebar
    if (appState.currentUser) {
      const uName = document.getElementById('sidebar-user-name');
      const uRole = document.getElementById('sidebar-user-role');
      if (uName) uName.textContent = appState.currentUser.full_name || appState.currentUser.username;
      if (uRole) {
        uRole.textContent = isStaff ? 'Employee' : (appState.currentUser.role || 'admin');
        uRole.style.color = isStaff ? '#38bdf8' : '#10b981';
      }
    }

    // Highlight Active Sidebar Item
    document.querySelectorAll('.sidebar-nav .nav-item').forEach(item => {
      item.classList.toggle('active', item.getAttribute('data-view') === hash);
    });

    // Highlight Active Bottom Navigation Item
    document.querySelectorAll('.bottom-nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-view') === hash);
    });

    // Update Page Header Title
    const heading = document.getElementById('page-heading');
    if (heading) {
      heading.textContent = isStaff && hash === 'employee-portal'
        ? `Employee: ${appState.currentUser.full_name}`
        : (this.viewTitles[hash] || 'Balaji Garments');
    }

    // Render & Mount View
    const targetView = this.views[hash] || (isStaff ? this.views['employee-portal'] : this.views.dashboard);
    mainContainer.innerHTML = typeof targetView.render === 'function' ? await targetView.render() : '';
    if (typeof targetView.mount === 'function') {
      await targetView.mount();
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  app.init();
});
