const backupService = require('../backend/services/backupService');

console.log('=====================================================');
console.log('   BALAJI GARMENTS - DATABASE RESTORE CLI UTILITY    ');
console.log('=====================================================');

const backups = backupService.listBackups();
if (backups.length === 0) {
  console.log('No backups found to restore.');
  process.exit(1);
}

// If specific backup id provided as CLI argument, use it; otherwise use latest
const targetId = process.argv[2] ? parseInt(process.argv[2], 10) : backups[0].id;
console.log(`Attempting restore from Backup Record ID: ${targetId}...`);

try {
  // Step 1: Verify integrity before restoring
  console.log('Step 1: Verifying SQLite structure & SHA-256 fingerprint...');
  const verify = backupService.verifyBackupIntegrity(targetId);
  if (!verify.ok) {
    throw new Error(`Integrity check failed: ${verify.error}`);
  }
  console.log('✓ Backup integrity verified.');

  // Step 2: Restore with pre-restore safety snapshot
  console.log('Step 2: Restoring with automatic rollback safeguard...');
  const res = backupService.restoreBackup(targetId);
  console.log('✓ RESTORE SUCCESSFUL!');
  console.log(`• Restored File: ${res.restored_from}`);
  console.log(`• Emergency Pre-Restore Snapshot: ${res.safety_snapshot}`);
  console.log('=====================================================');
  process.exit(0);
} catch (err) {
  console.error('✗ RESTORE FAILED:', err.message);
  process.exit(1);
}
