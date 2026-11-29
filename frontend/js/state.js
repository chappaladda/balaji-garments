// Client State Management
const appState = {
  currentUser: null,
  currentView: 'dashboard',
  shopSettings: null,
  employees: [],
  todayAttendance: [],

  init() {
    this.currentUser = api.getUser();
  },

  isAuthenticated() {
    return !!api.getToken();
  },

  isOwner() {
    return this.currentUser && this.currentUser.role === 'owner';
  }
};
