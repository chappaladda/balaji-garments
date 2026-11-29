const express = require('express');
const router = express.Router();

const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const employeeRoutes = require('./employeeRoutes');
const attendanceRoutes = require('./attendanceRoutes');
const salaryRoutes = require('./salaryRoutes');
const reportRoutes = require('./reportRoutes');
const backupRoutes = require('./backupRoutes');
const settingsRoutes = require('./settingsRoutes');
const supabaseRoutes = require('./supabaseRoutes');

// API Health Check
router.get('/health', (req, res) => {
  res.json({
    status: 'online',
    system: 'Balaji Garments Management System',
    timestamp: new Date().toISOString()
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/employees', employeeRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/salary', salaryRoutes);
router.use('/reports', reportRoutes);
router.use('/backups', backupRoutes);
router.use('/settings', settingsRoutes);
router.use('/supabase', supabaseRoutes);

module.exports = router;
