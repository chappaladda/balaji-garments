const express = require('express');
const router = express.Router();
const supabaseService = require('../services/supabaseService');
const { authenticateToken, requireRole } = require('../middleware/auth');

// GET /api/supabase/status (Admin only)
router.get('/status', authenticateToken, requireRole(['owner', 'manager']), async (req, res, next) => {
  try {
    const status = await supabaseService.getStatus();
    res.json(status);
  } catch (err) {
    next(err);
  }
});

// POST /api/supabase/test (Admin only)
router.post('/test', authenticateToken, requireRole(['owner', 'manager']), async (req, res, next) => {
  try {
    const result = await supabaseService.testConnection();
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
