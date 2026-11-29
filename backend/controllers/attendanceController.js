const attendanceService = require('../services/attendanceService');

class AttendanceController {
  async checkIn(req, res, next) {
    try {
      const result = await attendanceService.checkIn(req.body);
      res.json(result);
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }

  async checkOut(req, res, next) {
    try {
      const result = await attendanceService.checkOut(req.body);
      res.json(result);
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }

  getTodayRecords(req, res, next) {
    try {
      const records = attendanceService.getTodayRecords();
      res.json({ success: true, count: records.length, data: records });
    } catch (err) {
      next(err);
    }
  }

  getHistory(req, res, next) {
    try {
      const { employee_id, startDate, endDate, month, year } = req.query;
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
