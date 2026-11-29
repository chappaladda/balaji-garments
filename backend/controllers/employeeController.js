const employeeService = require('../services/employeeService');

class EmployeeController {
  getAll(req, res, next) {
    try {
      // Strict Isolation: Staff can ONLY see their own employee record
      if (req.user && req.user.role === 'staff') {
        const emp = req.user.employee_id ? employeeService.getById(req.user.employee_id) : null;
        const data = emp ? [emp] : [];
        return res.json({ success: true, count: data.length, data });
      }

      const { search, department, status, salary_type } = req.query;
      const employees = employeeService.getAll({ search, department, status, salary_type });
      res.json({ success: true, count: employees.length, data: employees });
    } catch (err) {
      next(err);
    }
  }

  getById(req, res, next) {
    try {
      // Strict Isolation: Staff can ONLY fetch their own profile details
      if (req.user && req.user.role === 'staff') {
        if (parseInt(req.params.id, 10) !== req.user.employee_id) {
          return res.status(403).json({ success: false, error: 'Access denied: You can only view your own profile.' });
        }
      }

      const emp = employeeService.getById(req.params.id);
      res.json({ success: true, data: emp });
    } catch (err) {
      res.status(404).json({ success: false, error: err.message });
    }
  }

  create(req, res, next) {
    try {
      const newEmp = employeeService.create(req.body);
      res.status(201).json({ success: true, data: newEmp, message: 'Employee registered successfully.' });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }

  update(req, res, next) {
    try {
      const updated = employeeService.update(req.params.id, req.body);
      res.json({ success: true, data: updated, message: 'Employee updated successfully.' });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }

  toggleStatus(req, res, next) {
    try {
      const updated = employeeService.toggleStatus(req.params.id);
      res.json({ success: true, data: updated, message: `Employee marked ${updated.status}.` });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }

  delete(req, res, next) {
    try {
      const result = employeeService.delete(req.params.id);
      res.json(result);
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }
}

module.exports = new EmployeeController();
