const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');
const { validateCheckIn, validateCheckOut } = require('../validators/attendanceValidator');
const { authenticateToken, requireRole } = require('../middleware/auth');

// Check-in and check-out can be called by employee kiosk or authenticated staff
router.post('/check-in', validateCheckIn, (req, res, next) => attendanceController.checkIn(req, res, next));
router.post('/check-out', validateCheckOut, (req, res, next) => attendanceController.checkOut(req, res, next));

// Attendance reporting & logs
router.get('/today', authenticateToken, (req, res, next) => attendanceController.getTodayRecords(req, res, next));
router.get('/history', authenticateToken, (req, res, next) => attendanceController.getHistory(req, res, next));

// Manual override requires owner or manager
router.post('/manual', authenticateToken, requireRole(['owner', 'manager']), (req, res, next) => attendanceController.recordManual(req, res, next));

module.exports = router;
