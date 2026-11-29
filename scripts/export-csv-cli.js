const fs = require('fs');
const path = require('path');
const reportService = require('../backend/services/reportService');
const config = require('../backend/config');

console.log('--- Generating Balaji Garments System CSV Exports ---');

const today = new Date().toISOString().split('T')[0];
const empCsv = reportService.exportEmployeesCsv();
const empPath = path.resolve(config.EXPORT_DIR, `employees_roster_${today}.csv`);
fs.writeFileSync(empPath, empCsv);
console.log(`✓ Exported Employee Roster CSV: ${empPath}`);

const attCsv = reportService.exportAttendanceCsv({});
const attPath = path.resolve(config.EXPORT_DIR, `attendance_all_${today}.csv`);
fs.writeFileSync(attPath, attCsv);
console.log(`✓ Exported Attendance History CSV: ${attPath}`);

const now = new Date();
const payCsv = reportService.exportPayrollCsv({ year: now.getFullYear(), month: now.getMonth() + 1 });
const payPath = path.resolve(config.EXPORT_DIR, `payroll_month_${today}.csv`);
fs.writeFileSync(payPath, payCsv);
console.log(`✓ Exported Monthly Payroll CSV: ${payPath}`);

console.log('=== CSV Exports Completed Successfully ===');
