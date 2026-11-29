const express = require('express');
const router = express.Router();
const settingsController = require('../controllers/settingsController');
const { authenticateToken, requireRole } = require('../middleware/auth');

// Public settings (e.g. shop name, coordinates for kiosk check-in)
router.get('/', (req, res, next) => settingsController.get(req, res, next));

// Update settings strictly reserved for Owner
router.put('/', authenticateToken, requireRole(['owner']), (req, res, next) => settingsController.update(req, res, next));

module.exports = router;
