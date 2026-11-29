const settingsService = require('../services/settingsService');

class SettingsController {
  get(req, res, next) {
    try {
      const settings = settingsService.getSettings();
      res.json({ success: true, data: settings });
    } catch (err) {
      next(err);
    }
  }

  update(req, res, next) {
    try {
      const updated = settingsService.updateSettings(req.body);
      res.json({ success: true, data: updated, message: 'Shop settings & Geofencing updated successfully.' });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }
}

module.exports = new SettingsController();
