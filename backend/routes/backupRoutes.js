const express = require('express');
const router = express.Router();
const backupController = require('../controllers/backupController');
const { authenticateToken, requireRole } = require('../middleware/auth');

// Backup management strictly reserved for Owner
router.use(authenticateToken);
router.use(requireRole(['owner']));

router.post('/', (req, res, next) => backupController.create(req, res, next));
router.get('/', (req, res, next) => backupController.list(req, res, next));
router.get('/:id/verify', (req, res, next) => backupController.verify(req, res, next));
router.post('/:id/restore', (req, res, next) => backupController.restore(req, res, next));
router.patch('/:id/toggle-protection', (req, res, next) => backupController.toggleProtection(req, res, next));
router.delete('/:id', (req, res, next) => backupController.delete(req, res, next));

module.exports = router;
