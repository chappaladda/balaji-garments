const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const db = require('../database/db');
const config = require('../config');
const { DatabaseSync } = require('node:sqlite');

function calculateFileSha256(filePath) {
  const fileBuffer = fs.readFileSync(filePath);
  const hashSum = crypto.createHash('sha256');
  hashSum.update(fileBuffer);
  return hashSum.digest('hex');
}

class BackupService {
  createBackup(label = 'manual') {
    // 1. First run live integrity check on active database
    const preCheck = db.runIntegrityCheck();
    if (!preCheck.ok) {
      throw new Error('Cannot create backup: Live database failed SQLite integrity check.');
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `balaji_backup_${label}_${timestamp}.sqlite`;
    const destPath = path.resolve(config.BACKUP_DIR, filename);

    // 2. Perform copy of SQLite DB file
    fs.copyFileSync(config.DB_PATH, destPath);

    // 3. Verify backup file exists and run PRAGMA integrity_check on the backup itself!
    const backupDb = new DatabaseSync(destPath);
    const integrityRows = backupDb.prepare('PRAGMA integrity_check;').all();
    const isIntegrityOk = integrityRows && integrityRows.length > 0 && Object.values(integrityRows[0])[0] === 'ok';

    if (!isIntegrityOk) {
      fs.unlinkSync(destPath);
      throw new Error('Created backup file failed internal SQLite integrity verification.');
    }

    // 4. Calculate SHA-256 checksum
    const stats = fs.statSync(destPath);
    const sha256 = calculateFileSha256(destPath);

    // 5. Save metadata into backups_metadata with is_protected = 1 (Protect backups from accidental deletion)
    db.execute(`
      INSERT INTO backups_metadata (filename, file_path, file_size, sha256_checksum, is_protected, integrity_status)
      VALUES (?, ?, ?, ?, 1, 'verified')
    `, [filename, destPath, stats.size, sha256]);

    return {
      success: true,
      filename,
      size_bytes: stats.size,
      sha256: sha256,
      integrity_status: 'verified',
      is_protected: true,
      message: 'Backup created successfully with verified SQLite integrity and SHA-256 checksum.'
    };
  }

  listBackups() {
    return db.queryAll('SELECT * FROM backups_metadata ORDER BY id DESC');
  }

  verifyBackupIntegrity(backupId) {
    const meta = db.queryOne('SELECT * FROM backups_metadata WHERE id = ?', [backupId]);
    if (!meta) throw new Error('Backup metadata not found.');

    if (!fs.existsSync(meta.file_path)) {
      db.execute("UPDATE backups_metadata SET integrity_status = 'file_missing' WHERE id = ?", [backupId]);
      return { ok: false, error: 'Backup file does not exist on disk.' };
    }

    // Check SHA-256
    const currentSha256 = calculateFileSha256(meta.file_path);
    if (currentSha256 !== meta.sha256_checksum) {
      db.execute("UPDATE backups_metadata SET integrity_status = 'checksum_mismatch' WHERE id = ?", [backupId]);
      return { ok: false, error: 'SHA-256 Checksum mismatch! File may have been altered or corrupted.' };
    }

    // Check SQLite integrity
    try {
      const backupDb = new DatabaseSync(meta.file_path);
      const rows = backupDb.prepare('PRAGMA integrity_check;').all();
      const isOk = rows && rows.length > 0 && Object.values(rows[0])[0] === 'ok';
      if (!isOk) {
        db.execute("UPDATE backups_metadata SET integrity_status = 'corrupt' WHERE id = ?", [backupId]);
        return { ok: false, error: 'SQLite integrity check reported corruption.' };
      }
    } catch (e) {
      db.execute("UPDATE backups_metadata SET integrity_status = 'read_error' WHERE id = ?", [backupId]);
      return { ok: false, error: e.message };
    }

    db.execute("UPDATE backups_metadata SET integrity_status = 'verified' WHERE id = ?", [backupId]);
    return { ok: true, checksum: currentSha256, message: 'Backup verified: SHA-256 and SQLite structure intact.' };
  }

  restoreBackup(backupId) {
    const meta = db.queryOne('SELECT * FROM backups_metadata WHERE id = ?', [backupId]);
    if (!meta) throw new Error('Backup metadata record not found.');

    if (!fs.existsSync(meta.file_path)) {
      throw new Error(`Backup file '${meta.filename}' not found on storage.`);
    }

    // 1. Verify integrity before restoring
    const verification = this.verifyBackupIntegrity(backupId);
    if (!verification.ok) {
      throw new Error(`Cannot restore: Integrity check failed (${verification.error})`);
    }

    // 2. Create emergency safety snapshot of current live database
    const emergencyFilename = `pre_restore_safety_${Date.now()}.sqlite`;
    const emergencyPath = path.resolve(config.BACKUP_DIR, emergencyFilename);
    if (fs.existsSync(config.DB_PATH)) {
      fs.copyFileSync(config.DB_PATH, emergencyPath);
    }

    // 3. Perform restoration
    fs.copyFileSync(meta.file_path, config.DB_PATH);

    // 4. Verify live DB integrity after restoration
    const postCheck = db.runIntegrityCheck();
    if (!postCheck.ok) {
      // Rollback
      if (fs.existsSync(emergencyPath)) {
        fs.copyFileSync(emergencyPath, config.DB_PATH);
      }
      throw new Error('Restored database failed integrity check! Rolled back to previous state.');
    }

    return {
      success: true,
      restored_from: meta.filename,
      safety_snapshot: emergencyFilename,
      message: 'Database successfully restored from verified backup.'
    };
  }

  deleteBackup(backupId, force = false) {
    const meta = db.queryOne('SELECT * FROM backups_metadata WHERE id = ?', [backupId]);
    if (!meta) throw new Error('Backup metadata not found.');

    // Protect backups from accidental deletion:
    if (meta.is_protected && !force) {
      throw new Error(`Protection Alert: Backup '${meta.filename}' is protected against accidental deletion. You must confirm deletion with force=true to proceed.`);
    }

    if (fs.existsSync(meta.file_path)) {
      fs.unlinkSync(meta.file_path);
    }

    db.execute('DELETE FROM backups_metadata WHERE id = ?', [backupId]);
    return { success: true, message: `Backup '${meta.filename}' deleted.` };
  }

  toggleProtection(backupId) {
    const meta = db.queryOne('SELECT * FROM backups_metadata WHERE id = ?', [backupId]);
    if (!meta) throw new Error('Backup metadata not found.');

    const newStatus = meta.is_protected === 1 ? 0 : 1;
    db.execute('UPDATE backups_metadata SET is_protected = ? WHERE id = ?', [newStatus, backupId]);
    return {
      success: true,
      backup_id: backupId,
      is_protected: newStatus === 1
    };
  }
}

module.exports = new BackupService();
