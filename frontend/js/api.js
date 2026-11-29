// API Request Client
const api = {
  getToken() {
    return localStorage.getItem('bg_auth_token');
  },

  setToken(token) {
    if (token) {
      localStorage.setItem('bg_auth_token', token);
    } else {
      localStorage.removeItem('bg_auth_token');
    }
  },

  getUser() {
    try {
      const u = localStorage.getItem('bg_user_data');
      return u ? JSON.parse(u) : null;
    } catch (e) {
      return null;
    }
  },

  setUser(user) {
    if (user) {
      localStorage.setItem('bg_user_data', JSON.stringify(user));
    } else {
      localStorage.removeItem('bg_user_data');
    }
  },

  async request(endpoint, options = {}) {
    let baseUrl = '/api';
    if (typeof window !== 'undefined' && window.location) {
      if (window.location.protocol === 'file:') {
        baseUrl = 'http://localhost:4000/api';
      } else if (
        (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
        window.location.port &&
        window.location.port !== '4000'
      ) {
        // Dev server on alternate port (e.g. Live Server on 5500) connecting to backend
        baseUrl = `http://${window.location.hostname}:4000/api`;
      }
    }
    const url = endpoint.startsWith('http') ? endpoint : `${baseUrl}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const config = {
      ...options,
      headers
    };

    if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
      config.body = JSON.stringify(options.body);
    }

    try {
      const response = await fetch(url, config);

      // Check if response is file download (e.g. CSV)
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('text/csv')) {
        return await response.text();
      }

      let data;
      try {
        data = await response.json();
      } catch (parseErr) {
        data = { error: `HTTP ${response.status} ${response.statusText}` };
      }

      if (!response.ok) {
        if (response.status === 401 && !endpoint.includes('/auth/login')) {
          this.setToken(null);
          this.setUser(null);
          window.location.hash = '#login';
          const sessErr = new Error('Session expired or unauthorized. Please sign in again.');
          sessErr.status = 401;
          throw sessErr;
        }

        const err = new Error(data.error || `Request failed with status ${response.status}`);
        err.data = data;
        err.status = response.status;
        throw err;
      }

      return data;
    } catch (err) {
      console.error(`API Error on [${url}]:`, err);
      throw err;
    }
  },

  get(endpoint, params = {}) {
    const query = new URLSearchParams(params).toString();
    const url = query ? `${endpoint}?${query}` : endpoint;
    return this.request(url, { method: 'GET' });
  },

  post(endpoint, body) {
    return this.request(endpoint, { method: 'POST', body });
  },

  put(endpoint, body) {
    return this.request(endpoint, { method: 'PUT', body });
  },

  patch(endpoint, body) {
    return this.request(endpoint, { method: 'PATCH', body });
  },

  delete(endpoint, body) {
    return this.request(endpoint, { method: 'DELETE', body });
  },

  // Helper to trigger browser CSV download
  downloadCsv(csvContent, filename) {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
};
