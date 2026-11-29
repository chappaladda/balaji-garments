const salaryService = require('../services/salaryService');

class SalaryController {
  calculate(req, res, next) {
    try {
      const { year, month } = req.body;
      if (!year || !month) {
        return res.status(400).json({ success: false, error: 'Year and Month are required.' });
      }
      const payrolls = salaryService.calculateMonthlyPayroll(parseInt(year, 10), parseInt(month, 10));
      res.json({ success: true, count: payrolls.length, data: payrolls });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }

  getPayrolls(req, res, next) {
    try {
      const { year, month } = req.query;
      let payrolls = salaryService.getPayrolls(
        year ? parseInt(year, 10) : null,
        month ? parseInt(month, 10) : null
      );
      // Strict Isolation: Staff can ONLY view their own payroll records
      if (req.user && req.user.role === 'staff') {
        payrolls = payrolls.filter(p => p.employee_id === req.user.employee_id);
      }
      res.json({ success: true, count: payrolls.length, data: payrolls });
    } catch (err) {
      next(err);
    }
  }

  recordPayment(req, res, next) {
    try {
      const result = salaryService.recordPayment(req.body);
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }

  addAdvance(req, res, next) {
    try {
      const result = salaryService.addAdvance(req.body);
      res.status(201).json({ success: true, data: result, message: 'Salary advance recorded.' });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }

  getAdvances(req, res, next) {
    try {
      let { employee_id } = req.query;
      // Strict Isolation: Staff can ONLY fetch their own advances
      if (req.user && req.user.role === 'staff') {
        if (!req.user.employee_id) {
          return res.status(403).json({ success: false, error: 'Staff account has no linked employee profile.' });
        }
        employee_id = req.user.employee_id;
      }
      const advances = salaryService.getAdvances(employee_id ? parseInt(employee_id, 10) : null);
      res.json({ success: true, count: advances.length, data: advances });
    } catch (err) {
      next(err);
    }
  }

  getSalarySlip(req, res, next) {
    try {
      const slipData = salaryService.getSalarySlip(req.params.id);
      // Strict Isolation: Staff can ONLY view their own salary slip
      if (req.user && req.user.role === 'staff') {
        if (slipData.payroll && slipData.payroll.employee_id !== req.user.employee_id) {
          return res.status(403).json({ success: false, error: 'Access denied: You can only view your own salary slip.' });
        }
      }
      res.json({ success: true, data: slipData });
    } catch (err) {
      res.status(404).json({ success: false, error: err.message });
    }
  }
}

module.exports = new SalaryController();
