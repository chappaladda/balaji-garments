const assert = require('assert');
const config = require('../backend/config');
const db = require('../backend/database/db');
const auth = require('../backend/services/authService');
const employeeService = require('../backend/services/employeeService');
const app = require('../server');

const TEST_PORT = 4098;

async function testIsolation() {
  console.log('--- STARTING COMPREHENSIVE STAFF DATA ISOLATION TESTS ---');

  // Start internal test server
  const server = await new Promise(resolve => {
    const s = app.listen(TEST_PORT, () => resolve(s));
  });

  // Clean any previous test leftovers
  db.execute("DELETE FROM users WHERE employee_id IN (SELECT id FROM employees WHERE phone LIKE '9999%')");
  db.execute("DELETE FROM users WHERE username IN ('ramesh_test', 'suresh_test')");
  db.execute("DELETE FROM employees WHERE phone LIKE '9999%'");

  const randPhone1 = '9999' + Math.floor(100000 + Math.random() * 900000);
  const randPhone2 = '9999' + Math.floor(100000 + Math.random() * 900000);

  // 1. Create two test employees
  const emp1 = employeeService.create({
    full_name: 'Staff Ramesh Kumar',
    phone: randPhone1,
    designation: 'Sales',
    department: 'Sales',
    joining_date: '2026-01-01',
    salary_type: 'monthly',
    basic_salary: 20000
  });

  const emp2 = employeeService.create({
    full_name: 'Staff Suresh Singh',
    phone: randPhone2,
    designation: 'Cashier',
    department: 'Accounts',
    joining_date: '2026-01-01',
    salary_type: 'monthly',
    basic_salary: 22000
  });

  // 2. Create user accounts for both
  const bcrypt = require('bcryptjs');
  const salt = bcrypt.genSaltSync(10);
  const pwdHash = bcrypt.hashSync('StaffSecret123', salt);

  db.execute(`
    INSERT INTO users (username, password_hash, full_name, role, employee_id, is_active)
    VALUES 
      ('ramesh_test', ?, 'Staff Ramesh Kumar', 'staff', ?, 1),
      ('suresh_test', ?, 'Staff Suresh Singh', 'staff', ?, 1)
  `, [pwdHash, emp1.id, pwdHash, emp2.id]);

  // 3. Login as Ramesh
  const rameshLogin = await auth.login('ramesh_test', 'StaffSecret123', 'staff');
  const rameshToken = rameshLogin.token;

  // 4. Login as Admin
  const adminLogin = await auth.login('adminbalajisumit', 'Kannu@1984!@#', 'admin');
  const adminToken = adminLogin.token;

  // Helper fetch
  const get = async (path, token) => {
    const res = await fetch(`http://localhost:${TEST_PORT}/api${path}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  };

  // TEST A: Ramesh calls /employees -> must ONLY return Ramesh, NOT Suresh!
  const empRes = await get('/employees', rameshToken);
  assert.strictEqual(empRes.status, 200);
  assert.strictEqual(empRes.data.count, 1, 'Staff must only receive 1 employee (themselves)');
  assert.strictEqual(empRes.data.data[0].id, emp1.id, 'Staff must only see their own ID');
  console.log('✓ PASS: Staff /employees only returns self record (Total records seen:', empRes.data.count, ')');

  // TEST B: Ramesh tries to get Suresh profile /employees/:sureshId -> 403 Forbidden!
  const sureshProfileRes = await get(`/employees/${emp2.id}`, rameshToken);
  assert.strictEqual(sureshProfileRes.status, 403, 'Access to another profile must be 403');
  console.log('✓ PASS: Staff blocked (403) from accessing another employee profile');

  // TEST C: Ramesh tries to query Suresh attendance history -> backend enforces Ramesh ID!
  const attHistRes = await get(`/attendance/history?employee_id=${emp2.id}`, rameshToken);
  assert.strictEqual(attHistRes.status, 200);
  // Verify any returned records belong to emp1 (Ramesh), NOT emp2!
  attHistRes.data.data.forEach(r => {
    assert.strictEqual(r.employee_id, emp1.id, 'Backend must force query to staff own ID');
  });
  console.log('✓ PASS: Staff attendance history forced to self ID, ignores param tampering');

  // TEST D: Ramesh tries to view Suresh advances /salary/advances?employee_id=:sureshId -> forced to Ramesh!
  const advRes = await get(`/salary/advances?employee_id=${emp2.id}`, rameshToken);
  assert.strictEqual(advRes.status, 200);
  advRes.data.data.forEach(a => {
    assert.strictEqual(a.employee_id, emp1.id, 'Advances query forced to self ID');
  });
  console.log('✓ PASS: Staff advances query forced to self ID, ignores param tampering');

  // TEST E: Ramesh tries to access Admin Reports (/reports/dashboard) -> 403 Forbidden!
  const reportRes = await get('/reports/dashboard', rameshToken);
  assert.strictEqual(reportRes.status, 403, 'Staff must be blocked from reports');
  console.log('✓ PASS: Staff strictly blocked (403) from Admin Dashboard & Reports');

  // TEST F: Admin calls /employees and /reports/dashboard -> Full Access!
  const adminEmpRes = await get('/employees', adminToken);
  assert.ok(adminEmpRes.data.count >= 2, 'Admin can see all employees');
  const adminReportRes = await get('/reports/dashboard', adminToken);
  assert.strictEqual(adminReportRes.status, 200, 'Admin can view full reports');
  console.log('✓ PASS: Admin has full master visibility over all employees (Count:', adminEmpRes.data.count, ')');

  // Cleanup test users and employees
  db.execute('DELETE FROM users WHERE employee_id IN (?, ?)', [emp1.id, emp2.id]);
  db.execute('DELETE FROM employees WHERE id IN (?, ?)', [emp1.id, emp2.id]);
  server.close();
  console.log('✓ Teardown: Test records cleaned up successfully.');

  console.log('\n========================================================');
  console.log('   ALL DATA ISOLATION TESTS PASSED WITH 100% SUCCESS!   ');
  console.log('========================================================');
}

testIsolation().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
