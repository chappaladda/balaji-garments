const express = require('express');
const router = express.Router();
const salaryController = require('../controllers/salaryController');
const { validateAdvance, validatePayment } = require('../validators/salaryValidator');
const { authenticateToken, requireRole } = require('../middleware/auth');

router.use(authenticateToken);

// Calculation & payroll retrieval (Owner / Manager)
router.post('/calculate', requireRole(['owner', 'manager']), (req, res, next) => salaryController.calculate(req, res, next));
router.get('/payrolls', requireRole(['owner', 'manager']), (req, res, next) => salaryController.getPayrolls(req, res, next));
router.post('/pay', requireRole(['owner']), validatePayment, (req, res, next) => salaryController.recordPayment(req, res, next));

// Advances
router.post('/advances', requireRole(['owner', 'manager']), validateAdvance, (req, res, next) => salaryController.addAdvance(req, res, next));
router.get('/advances', requireRole(['owner', 'manager']), (req, res, next) => salaryController.getAdvances(req, res, next));

// Payslip
router.get('/payslip/:id', (req, res, next) => salaryController.getSalarySlip(req, res, next));

module.exports = router;
