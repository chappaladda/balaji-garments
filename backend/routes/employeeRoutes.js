const express = require('express');
const router = express.Router();
const employeeController = require('../controllers/employeeController');
const { validateEmployee } = require('../validators/employeeValidator');
const { authenticateToken, requireRole } = require('../middleware/auth');

// Employees can be listed by authenticated users
router.get('/', authenticateToken, (req, res, next) => employeeController.getAll(req, res, next));
router.get('/:id', authenticateToken, (req, res, next) => employeeController.getById(req, res, next));

// Employee modifications require owner or manager role
router.post('/', authenticateToken, requireRole(['owner', 'manager']), validateEmployee, (req, res, next) => employeeController.create(req, res, next));
router.put('/:id', authenticateToken, requireRole(['owner', 'manager']), validateEmployee, (req, res, next) => employeeController.update(req, res, next));
router.patch('/:id/toggle-status', authenticateToken, requireRole(['owner', 'manager']), (req, res, next) => employeeController.toggleStatus(req, res, next));
router.delete('/:id', authenticateToken, requireRole(['owner']), (req, res, next) => employeeController.delete(req, res, next));

module.exports = router;
