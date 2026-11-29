const db = require('../backend/database/db');

console.log('--- Cleaning Up Test Data & Duplicate Records ---');

// 1. Delete test users
db.execute("DELETE FROM users WHERE employee_id >= 5 OR username LIKE 'staff_test_%'");
console.log('✓ Cleaned test users.');

// 2. Delete test attendance, payrolls, advances
db.execute("DELETE FROM attendance WHERE employee_id >= 5");
db.execute("DELETE FROM salary_advances WHERE employee_id >= 5");
db.execute("DELETE FROM payroll_payments WHERE employee_id >= 5");
db.execute("DELETE FROM payrolls WHERE employee_id >= 5");
console.log('✓ Cleaned test attendance and payrolls.');

// 3. Delete duplicate test employees
db.execute("DELETE FROM employees WHERE id >= 5");
console.log('✓ Cleaned test employees.');

console.log('\n--- Active Clean Employees in Store: ---');
console.table(db.queryAll('SELECT id, emp_code, full_name, designation, department, phone FROM employees'));

console.log('\n--- Active Clean System Logins: ---');
console.table(db.queryAll('SELECT id, username, full_name, role, employee_id FROM users'));
