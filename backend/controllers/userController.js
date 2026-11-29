const userService = require('../services/userService');

class UserController {
  getAll(req, res, next) {
    try {
      const users = userService.getAllUsers();
      res.json({ success: true, count: users.length, data: users });
    } catch (err) {
      next(err);
    }
  }

  getById(req, res, next) {
    try {
      const user = userService.getUserById(req.params.id);
      res.json({ success: true, data: user });
    } catch (err) {
      res.status(404).json({ success: false, error: err.message });
    }
  }

  create(req, res, next) {
    try {
      const newUser = userService.createUser(req.body);
      res.status(201).json({ success: true, data: newUser, message: 'User account created successfully.' });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }

  updatePassword(req, res, next) {
    try {
      const { new_password } = req.body;
      const result = userService.updatePassword(req.params.id, new_password);
      res.json(result);
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }

  toggleActive(req, res, next) {
    try {
      const result = userService.toggleActive(req.params.id);
      res.json(result);
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }

  delete(req, res, next) {
    try {
      const result = userService.deleteUser(req.params.id);
      res.json(result);
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }
}

module.exports = new UserController();
