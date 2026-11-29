const authService = require('../services/authService');

class AuthController {
  async login(req, res, next) {
    try {
      const { username, password, portal } = req.body;
      const result = await authService.login(username, password, portal);
      res.json({ success: true, ...result });
    } catch (err) {
      const status = err.status || 401;
      res.status(status).json({
        success: false,
        error: err.message,
        locked: !!err.locked,
        secondsLeft: err.secondsLeft || 0,
        attemptsRemaining: err.attemptsRemaining !== undefined ? err.attemptsRemaining : null
      });
    }
  }

  async me(req, res, next) {
    try {
      res.json({ success: true, user: req.user });
    } catch (err) {
      next(err);
    }
  }

  async changePassword(req, res, next) {
    try {
      const { current_password, new_password } = req.body;
      if (!current_password || !new_password) {
        return res.status(400).json({ success: false, error: 'Current and new password required.' });
      }
      await authService.changePassword(req.user.id, current_password, new_password);
      res.json({ success: true, message: 'Password updated successfully.' });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }
}

module.exports = new AuthController();
