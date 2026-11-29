const reportService = require('../services/reportService');

class ReportController {
  getDashboard(req, res, next) {
    try {
      const data = reportService.getDashboardMetrics();
      res.json({ success: true, ...data });
    } catch (err) {
      next(err);
    }
  }

  getAttendanceReport(req, res, next) {
    try {
      const { startDate, endDate, employee_id } = req.query;
      const data = reportService.getAttendanceReport({ startDate, endDate, employee_id });
      res.json({ success: true, count: data.length, data });
    } catch (err) {
      next(err);
    }
  }

  exportAttendanceCsv(req, res, next) {
    try {
      const { startDate, endDate, employee_id } = req.query;
      const csv = reportService.exportAttendanceCsv({ startDate, endDate, employee_id });
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="balaji_attendance_report.csv"');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  }

  getPayrollReport(req, res, next) {
    try {
      const { year, month } = req.query;
      const data = reportService.getPayrollReport({
        year: year ? parseInt(year, 10) : null,
        month: month ? parseInt(month, 10) : null
      });
      res.json({ success: true, count: data.length, data });
    } catch (err) {
      next(err);
    }
  }

  exportPayrollCsv(req, res, next) {
    try {
      const { year, month } = req.query;
      const csv = reportService.exportPayrollCsv({
        year: year ? parseInt(year, 10) : null,
        month: month ? parseInt(month, 10) : null
      });
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="balaji_payroll_report.csv"');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  }

  exportEmployeesCsv(req, res, next) {
    try {
      const csv = reportService.exportEmployeesCsv();
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="balaji_employees_roster.csv"');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new ReportController();
