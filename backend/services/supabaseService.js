const config = require('../config');
const db = require('../database/db');

class SupabaseService {
  constructor() {
    this.url = config.SUPABASE_URL;
    this.key = config.SUPABASE_ANON_KEY;
    this.headers = {
      'apikey': this.key,
      'Authorization': `Bearer ${this.key}`,
      'Content-Type': 'application/json',
      'Prefer': 'return=representation'
    };
  }

  // 1. Test Cloud Connectivity
  async testConnection() {
    if (!this.url || !this.key) {
      return {
        connected: false,
        error: 'Supabase URL or Key not configured.'
      };
    }

    const startTime = Date.now();
    try {
      // Primary: Ping GoTrue auth health endpoint with 5s timeout
      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), 5000);

      const authRes = await fetch(`${this.url}/auth/v1/health`, {
        headers: { 'apikey': this.key },
        signal: controller.signal
      });
      clearTimeout(tid);
      const latencyMs = Date.now() - startTime;

      if (authRes.ok) {
        const authData = await authRes.json().catch(() => ({}));
        return {
          connected: true,
          projectUrl: this.url,
          projectRef: this.url.replace('https://', '').split('.')[0],
          service: authData.name || 'GoTrue / Supabase',
          latencyMs,
          timestamp: new Date().toISOString()
        };
      }
      
      // Secondary fallback: Ping REST API directly
      const restRes = await fetch(`${this.url}/rest/v1/users?limit=1`, {
        headers: this.headers,
        signal: AbortSignal.timeout(4000)
      });
      if (restRes.ok) {
        return {
          connected: true,
          projectUrl: this.url,
          projectRef: this.url.replace('https://', '').split('.')[0],
          service: 'Supabase REST API',
          latencyMs: Date.now() - startTime,
          timestamp: new Date().toISOString()
        };
      }

      return {
        connected: false,
        status: authRes.status,
        error: `HTTP ${authRes.status}: ${authRes.statusText}`,
        latencyMs
      };
    } catch (err) {
      // Try secondary REST ping before declaring offline
      try {
        const restRes = await fetch(`${this.url}/rest/v1/users?limit=1`, {
          headers: this.headers,
          signal: AbortSignal.timeout(4000)
        });
        if (restRes.ok) {
          return {
            connected: true,
            projectUrl: this.url,
            projectRef: this.url.replace('https://', '').split('.')[0],
            service: 'Supabase REST API',
            latencyMs: Date.now() - startTime,
            timestamp: new Date().toISOString()
          };
        }
      } catch (_) {}

      return {
        connected: false,
        error: err.name === 'AbortError' ? 'Connection timed out (5s)' : err.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  // 2. Discover Available Tables in Supabase Cloud
  async getCloudTables() {
    const candidateTables = [
      'profiles', 'products', 'orders', 'site_settings',
      'employees', 'attendance', 'salary_advances', 'payrolls', 'users'
    ];

    const results = {};
    await Promise.all(candidateTables.map(async (table) => {
      try {
        const res = await fetch(`${this.url}/rest/v1/${table}?limit=1`, {
          headers: this.headers,
          signal: AbortSignal.timeout(4000)
        });
        if (res.ok) {
          const sample = await res.json().catch(() => []);
          results[table] = {
            exists: true,
            sampleRecordCount: Array.isArray(sample) ? sample.length : 0
          };
        } else {
          results[table] = {
            exists: false,
            status: res.status
          };
        }
      } catch (e) {
        results[table] = { exists: false, error: e.message };
      }
    }));
    return results;
  }

  // 3. Overall Supabase Integration Status for Admin Portal
  async getStatus() {
    const conn = await this.testConnection();
    let tables = {};
    if (conn.connected) {
      tables = await this.getCloudTables();
    }

    return {
      success: true,
      connected: conn.connected,
      projectUrl: this.url,
      projectRef: this.url ? this.url.replace('https://', '').split('.')[0] : null,
      latencyMs: conn.latencyMs || null,
      error: conn.error || null,
      cloudTables: tables,
      localStats: {
        employeesCount: (db.queryOne('SELECT COUNT(*) as c FROM employees') || {}).c || 0,
        attendanceCount: (db.queryOne('SELECT COUNT(*) as c FROM attendance') || {}).c || 0,
        advancesCount: (db.queryOne('SELECT COUNT(*) as c FROM salary_advances') || {}).c || 0,
        payrollsCount: (db.queryOne('SELECT COUNT(*) as c FROM payrolls') || {}).c || 0
      }
    };
  }

  // 4. Safe Sync to Supabase Table if table exists
  async syncTable(tableName, rows) {
    if (!rows || rows.length === 0) return { synced: 0 };
    try {
      const res = await fetch(`${this.url}/rest/v1/${tableName}`, {
        method: 'POST',
        headers: {
          ...this.headers,
          'Prefer': 'resolution=merge-duplicates'
        },
        body: JSON.stringify(rows)
      });

      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Failed to sync to ${tableName}: ${res.status} ${errBody}`);
      }

      return { success: true, count: rows.length };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  // 5. Cloud-First: Live Upsert single row to Supabase
  async upsert(tableName, row) {
    if (!this.url || !this.key || !row) return null;
    try {
      const res = await fetch(`${this.url}/rest/v1/${tableName}`, {
        method: 'POST',
        headers: {
          ...this.headers,
          'Prefer': 'resolution=merge-duplicates,return=representation'
        },
        body: JSON.stringify(row)
      });
      if (res.ok) {
        const data = await res.json();
        return Array.isArray(data) ? data[0] : data;
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  // 6. Cloud-First: Live Delete from Supabase
  async delete(tableName, filterQuery) {
    if (!this.url || !this.key || !filterQuery) return null;
    try {
      await fetch(`${this.url}/rest/v1/${tableName}?${filterQuery}`, {
        method: 'DELETE',
        headers: this.headers
      });
    } catch (_) {}
  }
}

module.exports = new SupabaseService();
