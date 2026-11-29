const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { authenticateToken, requireRole } = require('../middleware/auth');

router.use(authenticateToken);
router.use(requireRole(['owner', 'manager']));

router.get('/dashboard', (req, res, next) => reportController.getDashboard(req, res, next));
router.get('/attendance', (req, res, next) => reportController.getAttendanceReport(req, res, next));
router.get('/attendance/csv', (req, res, next) => reportController.exportAttendanceCsv(req, res, next));
router.get('/payroll', (req, res, next) => reportController.getPayrollReport(req, res, next));
router.get('/payroll/csv', (req, res, next) => reportController.exportPayrollCsv(req, res, next));
router.get('/employees/csv', (req, res, next) => reportController.exportEmployeesCsv(req, res, next));

module.exports = router;
