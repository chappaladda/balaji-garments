const authService = require('../backend/services/authService');
const employeeService = require('../backend/services/employeeService');
const salaryService = require('../backend/services/salaryService');
const db = require('../backend/database/db');

async function runTests() {
  console.log('--- STARTING VERIFICATION TESTS ---');

  // TEST 1: Admin portal rejects staff account
  console.log('\n[TEST 1] Admin Portal Access Control:');
  try {
    await authService.login('rahul', 'staff123', 'admin');
    console.error('FAIL: Staff user was allowed to log in to admin portal!');
    process.exit(1);
  } catch (err) {
    if (err.message.includes('Admin Portal allows only Administrator accounts')) {
      console.log('✓ SUCCESS: Staff account blocked from Admin Portal with message:', err.message);
    } else {
      console.error('FAIL: Unexpected error:', err.message);
      process.exit(1);
    }
  }

  // Admin user can log in with portal: 'admin'
  const adminRes = await authService.login('admin', 'admin123', 'admin');
  console.log('✓ SUCCESS: Admin account successfully logged in to Admin Portal. Token generated for:', adminRes.user.full_name);

  // TEST 2: 3-Failed Password Attempts Lockout (1 minute)
  console.log('\n[TEST 2] 3-Failed Password Lockout:');
  authService.clearLockout('test_lockout_user');

  // Create a temporary test user
  const bcrypt = require('bcryptjs');
  const salt = bcrypt.genSaltSync(10);
  const hash = bcrypt.hashSync('correct_pass', salt);
  db.execute(`
    INSERT INTO users (username, password_hash, full_name, email, phone, role, is_active)
    VALUES ('test_lockout_user', ?, 'Test Lockout', 'lockout@test.com', '9999900000', 'staff', 1)
  `, [hash]);

  try {
    // Attempt 1: Wrong pass
    try {
      await authService.login('test_lockout_user', 'wrong1');
    } catch (e) {
      console.log(`✓ Attempt 1 rejected: ${e.message} (Remaining: ${e.attemptsRemaining})`);
      if (e.attemptsRemaining !== 2) throw new Error('Expected 2 attempts remaining');
    }

    // Attempt 2: Wrong pass
    try {
      await authService.login('test_lockout_user', 'wrong2');
    } catch (e) {
      console.log(`✓ Attempt 2 rejected: ${e.message} (Remaining: ${e.attemptsRemaining})`);
      if (e.attemptsRemaining !== 1) throw new Error('Expected 1 attempt remaining');
    }

    // Attempt 3: Wrong pass -> Must trigger 1-minute lockout!
    try {
      await authService.login('test_lockout_user', 'wrong3');
    } catch (e) {
      console.log(`✓ Attempt 3 triggered Lockout: ${e.message} (Locked: ${e.locked}, Seconds: ${e.secondsLeft})`);
      if (!e.locked || e.secondsLeft <= 0) throw new Error('Expected 1-minute lockout');
    }

    // Attempt 4: Even with correct pass, user must be BLOCKED during lockout
    try {
      await authService.login('test_lockout_user', 'correct_pass');
      console.error('FAIL: User was able to log in during 1-minute lockout!');
      process.exit(1);
    } catch (e) {
      console.log(`✓ Attempt 4 during lockout blocked: ${e.message} (Seconds left: ${e.secondsLeft})`);
      if (!e.locked) throw new Error('Expected account to be blocked during lockout');
    }

    authService.clearLockout('test_lockout_user');
    // Now after clear, correct pass succeeds
    const successLogin = await authService.login('test_lockout_user', 'correct_pass');
    console.log('✓ SUCCESS: After lockout cleared/expired, user logged in successfully:', successLogin.user.username);
  } finally {
    db.execute("DELETE FROM users WHERE username = 'test_lockout_user'");
    authService.clearLockout('test_lockout_user');
  }

  // TEST 3: Employee Creation with Start Date, Basic Salary, and Advance Amount
  console.log('\n[TEST 3] Employee Creation, Salary, Start Date & Advance:');
  const newEmp = employeeService.create({
    full_name: 'Test Suresh Verma',
    phone: '9988771122',
    designation: 'Sales Executive',
    department: 'Sales',
    joining_date: '2026-11-01',
    basic_salary: 25000,
    salary_type: 'monthly',
    advance_amount: 3500,
    advance_reason: 'Diwali Festive Advance'
  });

  try {
    console.log('✓ Employee created:', newEmp.full_name, 'Code:', newEmp.emp_code);
    console.log('  Start Date:', newEmp.joining_date);
    console.log('  Basic Salary:', newEmp.basic_salary);
    console.log('  Pending Advance:', newEmp.pending_advances);

    if (newEmp.basic_salary !== 25000) throw new Error('Basic salary mismatch');
    if (newEmp.joining_date !== '2026-11-01') throw new Error('Joining date mismatch');
    if (newEmp.pending_advances !== 3500) throw new Error('Pending advance mismatch');

    // Verify advances list
    const advances = salaryService.getAdvances(newEmp.id);
    console.log(`✓ Fetched advances for employee (${advances.length} records):`);
    advances.forEach(a => console.log(`  - Date: ${a.advance_date}, Amount: ₹${a.amount}, Reason: "${a.reason}", Status: ${a.status}`));
    if (advances.length !== 1 || advances[0].amount !== 3500) throw new Error('Advances list verification failed');

    // Update Employee (update salary & start date, add second advance)
    const updatedEmp = employeeService.update(newEmp.id, {
      basic_salary: 28000,
      joining_date: '2026-10-15',
      advance_amount: 1500,
      advance_reason: 'Emergency Medical'
    });

    console.log('✓ Employee updated:');
    console.log('  New Basic Salary:', updatedEmp.basic_salary);
    console.log('  New Start Date:', updatedEmp.joining_date);
    console.log('  Total Pending Advances:', updatedEmp.pending_advances);

    if (updatedEmp.basic_salary !== 28000) throw new Error('Updated salary mismatch');
    if (updatedEmp.joining_date !== '2026-10-15') throw new Error('Updated joining date mismatch');
    if (updatedEmp.pending_advances !== 5000) throw new Error('Updated pending advances mismatch (expected 3500 + 1500 = 5000)');

    console.log('✓ SUCCESS: All salary, start date, and advance update requirements verified!');
  } finally {
    // Teardown
    db.execute('DELETE FROM salary_advances WHERE employee_id = ?', [newEmp.id]);
    db.execute('DELETE FROM users WHERE employee_id = ?', [newEmp.id]);
    db.execute('DELETE FROM employees WHERE id = ?', [newEmp.id]);
    console.log('✓ Teardown complete: Temporary test records cleaned up.');
  }

  console.log('\n========================================');
  console.log('ALL TESTS PASSED WITH 100% SUCCESS!');
  console.log('========================================');
}

runTests().catch(err => {
  console.error('Test script failed:', err);
  process.exit(1);
});
