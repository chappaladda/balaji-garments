const db = require('../database/db');

function escapeCsvField(val) {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

function arrayToCsv(headers, rows) {
  const headerLine = headers.map(h => escapeCsvField(h.label)).join(',');
  const dataLines = rows.map(row => {
    return headers.map(h => escapeCsvField(row[h.key])).join(',');
  });
  return [headerLine, ...dataLines].join('\r\n');
}

class ReportService {
  getDashboardMetrics() {
    const today = new Date().toISOString().split('T')[0];
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();
    const padMonth = String(currentMonth).padStart(2, '0');

    // 1. Employee stats
    const totalEmployees = db.queryOne("SELECT COUNT(*) as count FROM employees WHERE status = 'active'").count;
    
    // 2. Attendance stats today
    const presentToday = db.queryOne(`
      SELECT COUNT(*) as count FROM attendance 
      WHERE date = ? AND status IN ('present', 'late')
    `, [today]).count;

    const halfDayToday = db.queryOne(`
      SELECT COUNT(*) as count FROM attendance 
      WHERE date = ? AND status = 'half_day'
    `, [today]).count;

    const absentToday = Math.max(0, totalEmployees - (presentToday + halfDayToday));

    // 3. Current month payroll totals
    const payrollStats = db.queryOne(`
      SELECT 
        COALESCE(SUM(net_payable), 0) as total_payable,
        COALESCE(SUM(paid_amount), 0) as total_paid
      FROM payrolls
      WHERE month = ? AND year = ?
    `, [currentMonth, currentYear]);

    // 4. Recent Check-ins
    const recentCheckins = db.queryAll(`
      SELECT 
        a.id,
        a.date,
        a.check_in_time,
        a.check_in_distance,
        a.status,
        e.emp_code,
        e.full_name,
        e.designation
      FROM attendance a
      JOIN employees e ON a.employee_id = e.id
      ORDER BY a.date DESC, a.check_in_time DESC
      LIMIT 8
    `);

    return {
      metrics: {
        total_employees: totalEmployees,
        present_today: presentToday,
        half_day_today: halfDayToday,
        absent_today: absentToday,
        current_month_payable: payrollStats ? payrollStats.total_payable : 0,
        current_month_paid: payrollStats ? payrollStats.total_paid : 0,
        pending_salary_balance: payrollStats ? Math.max(0, payrollStats.total_payable - payrollStats.total_paid) : 0
      },
      recent_checkins: recentCheckins
    };
  }

  getAttendanceReport({ startDate, endDate, employee_id }) {
    let sql = `
      SELECT 
        a.date,
        e.emp_code,
        e.full_name,
        e.department,
        e.designation,
        a.status,
        COALESCE(a.check_in_time, '-') as check_in_time,
        COALESCE(ROUND(a.check_in_distance, 1), '-') as check_in_distance_m,
        COALESCE(a.check_out_time, '-') as check_out_time,
        COALESCE(a.work_hours, 0) as work_hours,
        COALESCE(a.remarks, '') as remarks
      FROM attendance a
      JOIN employees e ON a.employee_id = e.id
      WHERE 1=1
    `;
    const params = [];

    if (employee_id) {
      sql += ' AND a.employee_id = ?';
      params.push(employee_id);
    }
    if (startDate && endDate) {
      sql += ' AND a.date BETWEEN ? AND ?';
      params.push(startDate, endDate);
    }

    sql += ' ORDER BY a.date DESC, e.full_name ASC';
    return db.queryAll(sql, params);
  }

  exportAttendanceCsv({ startDate, endDate, employee_id }) {
    const data = this.getAttendanceReport({ startDate, endDate, employee_id });
    const headers = [
      { label: 'Date', key: 'date' },
      { label: 'Emp Code', key: 'emp_code' },
      { label: 'Employee Name', key: 'full_name' },
      { label: 'Department', key: 'department' },
      { label: 'Designation', key: 'designation' },
      { label: 'Status', key: 'status' },
      { label: 'Check In Time', key: 'check_in_time' },
      { label: 'Distance from Shop (m)', key: 'check_in_distance_m' },
      { label: 'Check Out Time', key: 'check_out_time' },
      { label: 'Work Hours', key: 'work_hours' },
      { label: 'Remarks', key: 'remarks' }
    ];
    return arrayToCsv(headers, data);
  }

  getPayrollReport({ year, month }) {
    let sql = `
      SELECT 
        e.emp_code,
        e.full_name,
        e.phone,
        e.designation,
        e.department,
        p.month,
        p.year,
        p.total_days,
        p.present_days,
        p.half_days,
        p.absent_days,
        p.base_salary,
        p.earned_salary,
        p.advances_deducted,
        p.bonus,
        p.net_payable,
        p.paid_amount,
        (p.net_payable - p.paid_amount) as remaining_balance,
        p.status,
        COALESCE(p.payment_mode, '-') as payment_mode
      FROM payrolls p
      JOIN employees e ON p.employee_id = e.id
      WHERE 1=1
    `;
    const params = [];
    if (year) {
      sql += ' AND p.year = ?';
      params.push(year);
    }
    if (month) {
      sql += ' AND p.month = ?';
      params.push(month);
    }
    sql += ' ORDER BY e.full_name ASC';
    return db.queryAll(sql, params);
  }

  exportPayrollCsv({ year, month }) {
    const data = this.getPayrollReport({ year, month });
    const headers = [
      { label: 'Emp Code', key: 'emp_code' },
      { label: 'Employee Name', key: 'full_name' },
      { label: 'Phone', key: 'phone' },
      { label: 'Designation', key: 'designation' },
      { label: 'Month', key: 'month' },
      { label: 'Year', key: 'year' },
      { label: 'Total Month Days', key: 'total_days' },
      { label: 'Present Days', key: 'present_days' },
      { label: 'Half Days', key: 'half_days' },
      { label: 'Absent Days', key: 'absent_days' },
      { label: 'Base Salary (₹)', key: 'base_salary' },
      { label: 'Earned Salary (₹)', key: 'earned_salary' },
      { label: 'Advances Deducted (₹)', key: 'advances_deducted' },
      { label: 'Net Payable (₹)', key: 'net_payable' },
      { label: 'Paid Amount (₹)', key: 'paid_amount' },
      { label: 'Balance Due (₹)', key: 'remaining_balance' },
      { label: 'Status', key: 'status' },
      { label: 'Payment Mode', key: 'payment_mode' }
    ];
    return arrayToCsv(headers, data);
  }

  exportEmployeesCsv() {
    const data = db.queryAll('SELECT * FROM employees ORDER BY id ASC');
    const headers = [
      { label: 'ID', key: 'id' },
      { label: 'Emp Code', key: 'emp_code' },
      { label: 'Full Name', key: 'full_name' },
      { label: 'Phone', key: 'phone' },
      { label: 'Email', key: 'email' },
      { label: 'Designation', key: 'designation' },
      { label: 'Department', key: 'department' },
      { label: 'Joining Date', key: 'joining_date' },
      { label: 'Salary Type', key: 'salary_type' },
      { label: 'Basic Salary (₹)', key: 'basic_salary' },
      { label: 'Daily Rate (₹)', key: 'daily_rate' },
      { label: 'Shift Start', key: 'shift_start' },
      { label: 'Shift End', key: 'shift_end' },
      { label: 'Status', key: 'status' }
    ];
    return arrayToCsv(headers, data);
  }
}

module.exports = new ReportService();
