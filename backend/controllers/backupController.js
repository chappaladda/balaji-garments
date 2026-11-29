const backupService = require('../services/backupService');

class BackupController {
  create(req, res, next) {
    try {
      const { label } = req.body;
      const result = backupService.createBackup(label || 'manual');
      res.status(201).json(result);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  }

  list(req, res, next) {
    try {
      const backups = backupService.listBackups();
      res.json({ success: true, count: backups.length, data: backups });
    } catch (err) {
      next(err);
    }
  }

  verify(req, res, next) {
    try {
      const result = backupService.verifyBackupIntegrity(req.params.id);
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }

  restore(req, res, next) {
    try {
      const result = backupService.restoreBackup(req.params.id);
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  }

  toggleProtection(req, res, next) {
    try {
      const result = backupService.toggleProtection(req.params.id);
      res.json(result);
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }

  delete(req, res, next) {
    try {
      const { force } = req.body;
      const result = backupService.deleteBackup(req.params.id, force === true);
      res.json(result);
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }
}

module.exports = new BackupController();
