const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authenticateToken, requireRole } = require('../middleware/auth');

router.use(authenticateToken);
router.use(requireRole(['owner', 'manager']));

router.get('/', (req, res, next) => userController.getAll(req, res, next));
router.get('/:id', (req, res, next) => userController.getById(req, res, next));
router.post('/', (req, res, next) => userController.create(req, res, next));
router.post('/:id/update-password', (req, res, next) => userController.updatePassword(req, res, next));
router.patch('/:id/toggle-active', (req, res, next) => userController.toggleActive(req, res, next));
router.delete('/:id', requireRole(['owner']), (req, res, next) => userController.delete(req, res, next));

module.exports = router;
