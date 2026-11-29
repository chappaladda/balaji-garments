const db = require('../database/db');
const supabaseService = require('./supabaseService');

class SalaryService {
  getDaysInMonth(year, month) {
    return new Date(year, month, 0).getDate();
  }

  calculateMonthlyPayroll(year, month) {
    const padMonth = String(month).padStart(2, '0');
    const monthStr = `${year}-${padMonth}`;
    const totalDays = this.getDaysInMonth(year, month);

    const employees = db.queryAll("SELECT * FROM employees WHERE status = 'active'");
    const payrolls = [];

    for (const emp of employees) {
      // 1. Fetch attendance records for this month
      const attendance = db.queryAll(`
        SELECT status FROM attendance
        WHERE employee_id = ? AND strftime('%Y-%m', date) = ?
      `, [emp.id, monthStr]);

      let presentDays = 0;
      let halfDays = 0;
      let lateDays = 0;

      attendance.forEach(rec => {
        if (rec.status === 'present') presentDays += 1;
        else if (rec.status === 'half_day') halfDays += 1;
        else if (rec.status === 'late') {
          presentDays += 1;
          lateDays += 1;
        }
      });

      const effectiveWorkDays = presentDays + (halfDays * 0.5);
      const absentDays = Math.max(0, totalDays - presentDays - halfDays);

      // 2. Compute earned salary
      let baseSalary = 0;
      let earnedSalary = 0;

      if (emp.salary_type === 'monthly') {
        baseSalary = emp.basic_salary;
        const perDayRate = totalDays > 0 ? baseSalary / totalDays : 0;
        earnedSalary = Math.round(perDayRate * effectiveWorkDays);
      } else {
        baseSalary = emp.daily_rate * totalDays;
        earnedSalary = Math.round(emp.daily_rate * effectiveWorkDays);
      }

      // 3. Pending Advances for this employee
      const advances = db.queryAll(`
        SELECT id, amount FROM salary_advances
        WHERE employee_id = ? AND status = 'pending' AND strftime('%Y-%m', advance_date) <= ?
      `, [emp.id, monthStr]);

      const advancesDeducted = advances.reduce((sum, a) => sum + a.amount, 0);
      const netPayable = Math.max(0, earnedSalary - advancesDeducted);

      // 4. Check if payroll record already exists
      const existing = db.queryOne(`
        SELECT * FROM payrolls WHERE employee_id = ? AND month = ? AND year = ?
      `, [emp.id, month, year]);

      let payrollId;
      if (existing) {
        // Keep existing paid_amount and status if already partially or fully paid
        const paidAmount = existing.paid_amount || 0;
        let status = 'calculated';
        if (paidAmount >= netPayable && netPayable > 0) status = 'paid';
        else if (paidAmount > 0) status = 'partially_paid';

        db.execute(`
          UPDATE payrolls SET
            total_days = ?,
            present_days = ?,
            half_days = ?,
            absent_days = ?,
            base_salary = ?,
            earned_salary = ?,
            advances_deducted = ?,
            net_payable = ?,
            status = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `, [totalDays, effectiveWorkDays, halfDays, absentDays, baseSalary, earnedSalary, advancesDeducted, netPayable, status, existing.id]);
        payrollId = existing.id;
      } else {
        const res = db.execute(`
          INSERT INTO payrolls (
            employee_id, month, year, total_days, present_days, half_days,
            absent_days, base_salary, earned_salary, advances_deducted,
            bonus, net_payable, paid_amount, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0, 'calculated')
        `, [emp.id, month, year, totalDays, effectiveWorkDays, halfDays, absentDays, baseSalary, earnedSalary, advancesDeducted, netPayable]);
        payrollId = res.lastInsertRowid;
      }

      payrolls.push({
        id: payrollId,
        employee_id: emp.id,
        emp_code: emp.emp_code,
        full_name: emp.full_name,
        salary_type: emp.salary_type,
        base_salary: baseSalary,
        total_days: totalDays,
        present_days: effectiveWorkDays,
        half_days: halfDays,
        absent_days: absentDays,
        earned_salary: earnedSalary,
        advances_deducted: advancesDeducted,
        net_payable: netPayable,
        paid_amount: existing ? existing.paid_amount : 0,
        status: existing ? existing.status : 'calculated'
      });
    }

    return payrolls;
  }

  getPayrolls(year, month) {
    let sql = `
      SELECT 
        p.*,
        e.emp_code,
        e.full_name,
        e.phone,
        e.designation,
        e.department,
        e.salary_type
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

  recordPayment({ payroll_id, amount, payment_date, payment_mode, reference_no, notes }) {
    const payroll = db.queryOne('SELECT * FROM payrolls WHERE id = ?', [payroll_id]);
    if (!payroll) throw new Error('Payroll record not found.');

    const payAmount = parseFloat(amount);
    const newPaidTotal = (payroll.paid_amount || 0) + payAmount;
    
    let newStatus = 'partially_paid';
    if (newPaidTotal >= payroll.net_payable) {
      newStatus = 'paid';
    }

    // Insert transaction
    db.execute(`
      INSERT INTO payroll_payments (
        payroll_id, employee_id, amount, payment_date, payment_mode, reference_no, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [payroll_id, payroll.employee_id, payAmount, payment_date || new Date().toISOString().split('T')[0], payment_mode || 'Cash', reference_no || null, notes || null]);

    // Update payroll record
    db.execute(`
      UPDATE payrolls SET
        paid_amount = ?,
        status = ?,
        payment_date = ?,
        payment_mode = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [newPaidTotal, newStatus, payment_date || new Date().toISOString().split('T')[0], payment_mode || 'Cash', payroll_id]);

    // Cloud-First: Live sync payroll update to Supabase Cloud
    supabaseService.upsert('payrolls', {
      id: payroll_id,
      paid_amount: newPaidTotal,
      status: newStatus,
      payment_date: payment_date || new Date().toISOString().split('T')[0],
      payment_mode: payment_mode || 'Cash'
    }).catch(() => {});

    // Mark advances as deducted if fully settled
    if (newStatus === 'paid') {
      db.execute(`
        UPDATE salary_advances SET status = 'deducted', payroll_id = ?
        WHERE employee_id = ? AND status = 'pending'
      `, [payroll_id, payroll.employee_id]);
    }

    return {
      success: true,
      payroll_id,
      paid_amount: newPaidTotal,
      remaining_balance: Math.max(0, payroll.net_payable - newPaidTotal),
      status: newStatus
    };
  }

  // Advances Management
  addAdvance({ employee_id, amount, advance_date, reason }) {
    const employee = db.queryOne('SELECT * FROM employees WHERE id = ?', [employee_id]);
    if (!employee) throw new Error('Employee not found.');

    const advDate = advance_date || new Date().toISOString().split('T')[0];
    const advReason = reason || 'Salary Advance';

    const result = db.execute(`
      INSERT INTO salary_advances (employee_id, amount, advance_date, reason, status)
      VALUES (?, ?, ?, ?, 'pending')
    `, [employee_id, parseFloat(amount), advDate, advReason]);

    // Cloud-First: Live sync advance to Supabase Cloud
    supabaseService.upsert('salary_advances', {
      id: result.lastInsertRowid,
      employee_id,
      amount: parseFloat(amount),
      advance_date: advDate,
      reason: advReason,
      status: 'pending'
    }).catch(() => {});

    return {
      id: result.lastInsertRowid,
      employee_id,
      employee_name: employee.full_name,
      amount: parseFloat(amount),
      status: 'pending'
    };
  }

  getAdvances(employee_id = null) {
    let sql = `
      SELECT 
        a.*,
        e.emp_code,
        e.full_name,
        e.designation
      FROM salary_advances a
      JOIN employees e ON a.employee_id = e.id
      WHERE 1=1
    `;
    const params = [];
    if (employee_id) {
      sql += ' AND a.employee_id = ?';
      params.push(employee_id);
    }
    sql += ' ORDER BY a.advance_date DESC';
    return db.queryAll(sql, params);
  }

  getSalarySlip(payroll_id) {
    const payroll = db.queryOne(`
      SELECT 
        p.*,
        e.emp_code,
        e.full_name,
        e.phone,
        e.designation,
        e.department,
        e.joining_date,
        e.salary_type
      FROM payrolls p
      JOIN employees e ON p.employee_id = e.id
      WHERE p.id = ?
    `, [payroll_id]);

    if (!payroll) throw new Error('Payroll record not found.');

    const shop = db.queryOne('SELECT * FROM shop_settings WHERE id = 1') || {
      shop_name: 'Balaji Garments',
      address: 'Main Market Complex, Delhi',
      phone: '+91 98765 43210',
      gst_number: '07AAAAA1234A1Z5'
    };

    const payments = db.queryAll('SELECT * FROM payroll_payments WHERE payroll_id = ? ORDER BY payment_date ASC', [payroll_id]);

    const monthNames = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    return {
      shop,
      payroll: {
        ...payroll,
        month_name: monthNames[payroll.month] || payroll.month,
        remaining_balance: Math.max(0, payroll.net_payable - (payroll.paid_amount || 0))
      },
      payment_history: payments
    };
  }
}

module.exports = new SalaryService();
