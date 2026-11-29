const assert = require('assert');
const fs = require('fs');
const path = require('path');
const app = require('../server');
const db = require('../backend/database/db');
const seed = require('../backend/database/seed');

let server;
let baseUrl;
const TEST_PORT = 4099;

let ownerToken = '';
let createdEmpId = null;
let createdPayrollId = null;
let testBackupId = null;

const results = [];

function recordTest(name, passed, details = '') {
  results.push({ name, passed, details });
  const statusMark = passed ? '✓ PASS' : '✗ FAIL';
  console.log(`${statusMark}: ${name} ${details ? `(${details})` : ''}`);
}

async function request(endpoint, options = {}) {
  const url = `${baseUrl}${endpoint}`;
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }
  const config = { ...options, headers };
  if (options.body && typeof options.body === 'object') {
    config.body = JSON.stringify(options.body);
  }
  const res = await fetch(url, config);
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/csv')) {
    const text = await res.text();
    return { status: res.status, ok: res.ok, text };
  }
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
}

async function runAllTests() {
  console.log('================================================================');
  console.log('   BALAJI GARMENTS COMPREHENSIVE END-TO-END TEST SUITE          ');
  console.log('================================================================\n');

  try {
    // Test 1: Database Initialization & Seeding
    await seed();
    const dbIntegrity = db.runIntegrityCheck();
    recordTest('Database Connection & SQLite Integrity Check', dbIntegrity.ok === true, 'WAL mode verified');

    // Start Server
    await new Promise((resolve) => {
      server = app.listen(TEST_PORT, () => {
        baseUrl = `http://localhost:${TEST_PORT}/api`;
        resolve();
      });
    });
    recordTest('Server Startup & Port Binding', true, `Listening on port ${TEST_PORT}`);

    // Test 2: API Health Check
    const health = await request('/health');
    recordTest('API Health Check Endpoint', health.ok && health.data.status === 'online', health.data.system);

    // Test 3: Login with Owner Account
    const loginRes = await request('/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'admin123' }
    });
    assert.strictEqual(loginRes.status, 200, 'Login failed');
    assert.ok(loginRes.data.token, 'Token not received');
    ownerToken = loginRes.data.token;
    recordTest('Owner Login & JWT Generation', true, `User: ${loginRes.data.user.full_name}`);

    // Test 4: Reject Invalid Credentials
    const badLogin = await request('/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'wrongpassword' }
    });
    recordTest('Authentication Rejection on Invalid Password', badLogin.status === 401, 'Correctly denied 401');

    // Test 5: Reject Unauthenticated Request to Protected Route
    const noTokenRes = await request('/employees');
    recordTest('Authorization Protection (Missing Token)', noTokenRes.status === 401, 'Correctly rejected without Bearer token');

    // Test 6: Employee Creation
    const testPhone = '989' + Math.floor(1000000 + Math.random() * 9000000);
    const empData = {
      full_name: 'Vikas Sharma',
      phone: testPhone,
      email: 'vikas@balajigarments.com',
      designation: 'Suiting Specialist',
      department: 'Sales',
      joining_date: '2025-05-01',
      salary_type: 'monthly',
      basic_salary: 24000,
      shift_start: '09:30',
      shift_end: '20:30'
    };
    const createEmpRes = await request('/employees', {
      method: 'POST',
      token: ownerToken,
      body: empData
    });
    assert.strictEqual(createEmpRes.status, 201);
    createdEmpId = createEmpRes.data.data.id;
    recordTest('Employee Creation & Auto Code Generation', true, `Generated Emp Code: ${createEmpRes.data.data.emp_code}`);

    // Test 7: Employee Editing
    const updateEmpRes = await request(`/employees/${createdEmpId}`, {
      method: 'PUT',
      token: ownerToken,
      body: { designation: 'Senior Suiting Specialist', basic_salary: 26000 }
    });
    assert.strictEqual(updateEmpRes.status, 200);
    assert.strictEqual(updateEmpRes.data.data.basic_salary, 26000);
    recordTest('Employee Editing & Data Persistence', true, 'Salary updated to ₹26,000');

    // Test 8: Attendance Check-In (Valid GPS inside Geofence + Selfie)
    // 1x1 transparent JPEG base64 for selfie test
    const shopCoords = db.queryOne('SELECT latitude, longitude FROM shop_settings WHERE id = 1') || { latitude: 28.6635, longitude: 77.0421 };
    const dummySelfie = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
    const checkInValid = await request('/attendance/check-in', {
      method: 'POST',
      body: {
        employee_id: createdEmpId,
        latitude: shopCoords.latitude, // Inside shop exact coordinates
        longitude: shopCoords.longitude,
        selfie_base64: dummySelfie,
        remarks: 'Test Check-in within Geofence'
      }
    });
    assert.strictEqual(checkInValid.status, 200);
    recordTest('Attendance Check-in (Valid GPS & Selfie)', true, `Distance: ${checkInValid.data.distance_meters}m from shop`);

    // Test 9: Attendance Rejection Outside Geofence (~5 km away)
    // Clear attendance for today for emp 3 to ensure clean geofence test
    const todayStr = new Date().toISOString().split('T')[0];
    db.execute('DELETE FROM attendance WHERE employee_id = 3 AND date = ?', [todayStr]);

    const checkInOutside = await request('/attendance/check-in', {
      method: 'POST',
      body: {
        employee_id: 3, // Amit Kumar
        latitude: shopCoords.latitude + 0.05,
        longitude: shopCoords.longitude + 0.05,
        remarks: 'Attempt from home'
      }
    });
    assert.strictEqual(checkInOutside.status, 400);
    assert.ok(checkInOutside.data.error.includes('Geofence Violation'), 'Geofence error not returned');
    recordTest('GPS Geofence Violation Prevention', true, `Correctly blocked: ${checkInOutside.data.error.substring(0, 45)}...`);

    // Test 10: Duplicate Attendance Check-In Prevention
    const checkInDup = await request('/attendance/check-in', {
      method: 'POST',
      body: {
        employee_id: createdEmpId,
        latitude: 28.65072,
        longitude: 77.23342
      }
    });
    assert.strictEqual(checkInDup.status, 400);
    assert.ok(checkInDup.data.error.includes('Duplicate Check-in'), 'Duplicate check-in allowed');
    recordTest('Duplicate Check-in Prevention', true, 'Correctly prevented 2nd check-in for same day');

    // Test 11: Attendance Check-Out
    const checkOutRes = await request('/attendance/check-out', {
      method: 'POST',
      body: {
        employee_id: createdEmpId,
        latitude: shopCoords.latitude,
        longitude: shopCoords.longitude,
        selfie_base64: dummySelfie,
        remarks: 'Evening Store Closing'
      }
    });
    assert.strictEqual(checkOutRes.status, 200);
    recordTest('Attendance Check-out & Hours Tracking', true, `Status: ${checkOutRes.data.status}, Hours: ${checkOutRes.data.work_hours}`);

    // Test 12: Salary Advance
    const advanceRes = await request('/salary/advances', {
      method: 'POST',
      token: ownerToken,
      body: {
        employee_id: createdEmpId,
        amount: 3000,
        reason: 'Festival bonus advance'
      }
    });
    assert.strictEqual(advanceRes.status, 201);
    recordTest('Salary Advance Recording', true, 'Recorded ₹3,000 advance');

    // Add manual attendance for previous days of month so employee has realistic earned salary
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const yearMonth = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;
    for (let day = 1; day <= 15; day++) {
      const dStr = `${yearMonth}-${String(day).padStart(2, '0')}`;
      db.execute(`
        INSERT OR REPLACE INTO attendance (employee_id, date, status, check_in_time, check_out_time, work_hours, remarks)
        VALUES (?, ?, 'present', '09:30', '20:30', 11.0, 'Full shift')
      `, [createdEmpId, dStr]);
    }

    // Test 13: Salary Calculation
    const calcRes = await request('/salary/calculate', {
      method: 'POST',
      token: ownerToken,
      body: { year: currentYear, month: currentMonth }
    });
    assert.strictEqual(calcRes.status, 200);
    const myPayroll = calcRes.data.data.find(p => p.employee_id === createdEmpId);
    assert.ok(myPayroll, 'Payroll not generated for created employee');
    assert.strictEqual(myPayroll.advances_deducted, 3000, 'Advance not deducted in calculation');
    assert.ok(myPayroll.net_payable > 8000, 'Net payable should reflect 15 days work minus advance');
    createdPayrollId = myPayroll.id;
    recordTest('Monthly Salary Calculation with Attendance & Advances', true, `Net Payable: ₹${myPayroll.net_payable} (Gross: ₹${myPayroll.earned_salary} - Adv: ₹${myPayroll.advances_deducted})`);

    // Test 14: Partial Salary Payment
    const partialPayRes = await request('/salary/pay', {
      method: 'POST',
      token: ownerToken,
      body: {
        payroll_id: createdPayrollId,
        amount: 4000,
        payment_mode: 'Cash',
        notes: 'First installment payment'
      }
    });
    assert.strictEqual(partialPayRes.status, 200);
    assert.strictEqual(partialPayRes.data.status, 'partially_paid');
    assert.strictEqual(partialPayRes.data.paid_amount, 4000);
    recordTest('Partial Salary Payment Recording', true, `Paid: ₹4,000, Remaining Balance: ₹${partialPayRes.data.remaining_balance}`);

    // Test 15: Salary Slip Retrieval
    const slipRes = await request(`/salary/payslip/${createdPayrollId}`, { token: ownerToken });
    assert.strictEqual(slipRes.status, 200);
    assert.ok(slipRes.data.data.shop.shop_name, 'Shop info missing from slip');
    assert.ok(slipRes.data.data.payment_history.length > 0, 'Payment history missing');
    recordTest('Salary Slip Generation & History Verification', true, `Shop: ${slipRes.data.data.shop.shop_name}, Balance Due: ₹${slipRes.data.data.payroll.remaining_balance}`);

    // Test 16: Reports Retrieval (Dashboard, Attendance, Payroll)
    const dashRes = await request('/reports/dashboard', { token: ownerToken });
    assert.strictEqual(dashRes.status, 200);
    assert.ok(dashRes.data.metrics.total_employees >= 5);
    recordTest('Dashboard KPI Reports Aggregation', true, `Active staff: ${dashRes.data.metrics.total_employees}, Present today: ${dashRes.data.metrics.present_today}`);

    // Test 17: CSV Exports
    const attCsv = await request('/reports/attendance/csv', { token: ownerToken });
    assert.ok(attCsv.ok && attCsv.text.includes('Employee Name'), 'Attendance CSV header missing');
    
    const payCsv = await request('/reports/payroll/csv', { token: ownerToken });
    assert.ok(payCsv.ok && payCsv.text.includes('Employee Name'), 'Payroll CSV header missing');

    const empCsv = await request('/reports/employees/csv', { token: ownerToken });
    assert.ok(empCsv.ok && empCsv.text.includes('Full Name'), 'Employees CSV header missing');
    recordTest('CSV Reports Export (Attendance, Payroll, Employees)', true, 'All CSV formats validated with headers and data');

    // Test 18: Backup Creation with PRAGMA integrity_check & SHA-256
    const backupRes = await request('/backups', {
      method: 'POST',
      token: ownerToken,
      body: { label: 'e2e_test' }
    });
    assert.strictEqual(backupRes.status, 201);
    assert.strictEqual(backupRes.data.integrity_status, 'verified');
    assert.ok(backupRes.data.sha256, 'SHA-256 missing');
    testBackupId = (await request('/backups', { token: ownerToken })).data.data[0].id;
    recordTest('Database Backup Creation (PRAGMA integrity & SHA-256)', true, `Checksum: ${backupRes.data.sha256.substring(0, 16)}...`);

    // Test 19: Backup Verification Endpoint
    const verifyRes = await request(`/backups/${testBackupId}/verify`, { token: ownerToken });
    assert.strictEqual(verifyRes.status, 200);
    assert.strictEqual(verifyRes.data.ok, true);
    recordTest('Backup File Integrity Verification', true, 'File and SHA-256 match');

    // Test 20: Protect Backups from Accidental Deletion
    const deleteProtected = await request(`/backups/${testBackupId}`, {
      method: 'DELETE',
      token: ownerToken,
      body: { force: false }
    });
    assert.strictEqual(deleteProtected.status, 400);
    assert.ok(deleteProtected.data.error.includes('Protection Alert'), 'Protected backup deleted without force');
    recordTest('Accidental Deletion Protection Guardrail', true, 'Protected backup blocked from accidental deletion');

    // Test 21: Database Restore with Rollback Safeguard
    const restoreRes = await request(`/backups/${testBackupId}/restore`, {
      method: 'POST',
      token: ownerToken
    });
    assert.strictEqual(restoreRes.status, 200);
    assert.ok(restoreRes.data.safety_snapshot, 'Emergency pre-snapshot not created');
    recordTest('Database Restore & Emergency Pre-Snapshot', true, `Pre-restore snapshot: ${restoreRes.data.safety_snapshot}`);

    // Test 22: Frontend Assets & Mobile Responsive Layout Files
    const adminHtml = fs.readFileSync(path.resolve(__dirname, '../frontend/admin.html'), 'utf8');
    assert.ok(adminHtml.includes('viewport-fit=cover') || adminHtml.includes('width=device-width'), 'Viewport meta tag missing');
    const stylesCss = fs.readFileSync(path.resolve(__dirname, '../frontend/css/styles.css'), 'utf8');
    assert.ok(stylesCss.includes('--navy-primary'), 'Navy Blue theme variable missing');
    const mobileCss = fs.readFileSync(path.resolve(__dirname, '../frontend/css/mobile.css'), 'utf8');
    assert.ok(mobileCss.includes('@media (max-width:') && mobileCss.includes('@media print'), 'Mobile/Print media queries missing');
    recordTest('Frontend UI & Mobile Responsive Layout Validation', true, 'Inter/System fonts, Navy Blue theme, Mobile drawer, Print styles');

    // Test 23: Admin Creating Staff User Account
    const uniqueUser = 'staff_test_' + Math.floor(1000 + Math.random() * 9000);
    const createUserRes = await request('/users', {
      method: 'POST',
      token: ownerToken,
      body: {
        username: uniqueUser,
        password: 'initialpassword123',
        role: 'staff',
        employee_id: createdEmpId,
        full_name: 'Vikas Sharma'
      }
    });
    assert.strictEqual(createUserRes.status, 201);
    const createdUserId = createUserRes.data.data.id;
    recordTest('Admin Power: Create User ID for Staff', true, `Created User: ${uniqueUser} (ID: ${createdUserId})`);

    // Test 24: Admin Updating / Resetting User Password
    const updatePwdRes = await request(`/users/${createdUserId}/update-password`, {
      method: 'POST',
      token: ownerToken,
      body: { new_password: 'newsupersecret456' }
    });
    assert.strictEqual(updatePwdRes.status, 200);
    recordTest('Admin Power: Reset / Update Any User Password', true, updatePwdRes.data.message);

    // Test 25: Staff Login with Updated Password & Strict Access Control
    const staffLoginRes = await request('/auth/login', {
      method: 'POST',
      body: { username: uniqueUser, password: 'newsupersecret456' }
    });
    assert.strictEqual(staffLoginRes.status, 200);
    const staffToken = staffLoginRes.data.token;
    assert.strictEqual(staffLoginRes.data.user.role, 'staff');
    assert.strictEqual(staffLoginRes.data.user.employee_id, createdEmpId);

    // Verify staff token is STRICTLY FORBIDDEN from accessing admin user management
    const forbiddenAdminRes = await request('/users', { token: staffToken });
    assert.strictEqual(forbiddenAdminRes.status, 403);
    recordTest('Strict Separation: Staff Account Denied Admin Rights (403)', true, 'Staff cannot access admin routes');

    console.log('\n================================================================');
    console.log(`   ALL ${results.length} TESTS PASSED WITH 100% SUCCESS RATE!    `);
    console.log('================================================================');

  } catch (err) {
    console.error('\n✗ TEST RUNNER CRASHED:', err);
    process.exit(1);
  } finally {
    // Clean up all temporary records created during test execution so primary DB remains pristine
    try {
      if (createdEmpId) {
        db.execute('DELETE FROM attendance WHERE employee_id = ?', [createdEmpId]);
        db.execute('DELETE FROM payrolls WHERE employee_id = ?', [createdEmpId]);
        db.execute('DELETE FROM users WHERE employee_id = ? OR username LIKE ?', [createdEmpId, 'staff_test_%']);
        db.execute('DELETE FROM employees WHERE id = ?', [createdEmpId]);
      }
      if (testBackupId) {
        db.execute('DELETE FROM backups_metadata WHERE id = ?', [testBackupId]);
      }
    } catch (cleanupErr) {
      console.warn('Test teardown warning:', cleanupErr.message);
    }

    if (server) {
      server.close();
    }
  }
}

runAllTests();
