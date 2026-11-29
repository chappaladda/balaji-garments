const attendanceService = require('../services/attendanceService');

class AttendanceController {
  async checkIn(req, res, next) {
    try {
      // Strict Isolation: Staff can ONLY check in for their own employee_id
      if (req.user && req.user.role === 'staff') {
        if (!req.user.employee_id) {
          return res.status(403).json({ success: false, error: 'Staff account has no linked employee profile.' });
        }
        req.body.employee_id = req.user.employee_id;
      }
      const result = await attendanceService.checkIn(req.body);
      res.json(result);
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }

  async checkOut(req, res, next) {
    try {
      // Strict Isolation: Staff can ONLY check out for their own employee_id
      if (req.user && req.user.role === 'staff') {
        if (!req.user.employee_id) {
          return res.status(403).json({ success: false, error: 'Staff account has no linked employee profile.' });
        }
        req.body.employee_id = req.user.employee_id;
      }
      const result = await attendanceService.checkOut(req.body);
      res.json(result);
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }

  getTodayRecords(req, res, next) {
    try {
      let records = attendanceService.getTodayRecords();
      // Strict Isolation: Staff can ONLY view their own today status
      if (req.user && req.user.role === 'staff') {
        records = records.filter(r => r.employee_id === req.user.employee_id);
      }
      res.json({ success: true, count: records.length, data: records });
    } catch (err) {
      next(err);
    }
  }

  getHistory(req, res, next) {
    try {
      let { employee_id, startDate, endDate, month, year } = req.query;
      // Strict Isolation: Staff can ONLY query their own attendance history
      if (req.user && req.user.role === 'staff') {
        if (!req.user.employee_id) {
          return res.status(403).json({ success: false, error: 'Staff account has no linked employee profile.' });
        }
        employee_id = req.user.employee_id;
      }
      const history = attendanceService.getAttendanceHistory({ employee_id, startDate, endDate, month, year });
      res.json({ success: true, count: history.length, data: history });
    } catch (err) {
      next(err);
    }
  }

  recordManual(req, res, next) {
    try {
      const result = attendanceService.recordManualAttendance(req.body);
      res.json({ success: true, message: 'Attendance record saved successfully.' });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }
}

module.exports = new AttendanceController();
