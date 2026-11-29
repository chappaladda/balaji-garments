const backupService = require('../backend/services/backupService');

console.log('=====================================================');
console.log('   BALAJI GARMENTS - DATABASE BACKUP CLI UTILITY     ');
console.log('=====================================================');

try {
  const result = backupService.createBackup('cli_manual');
  console.log('✓ SUCCESS: Database backup created successfully!');
  console.log(`• Filename: ${result.filename}`);
  console.log(`• Size: ${(result.size_bytes / 1024).toFixed(2)} KB`);
  console.log(`• SHA-256 Checksum: ${result.sha256}`);
  console.log(`• SQLite Integrity Status: ${result.integrity_status}`);
  console.log(`• Protected from Accidental Deletion: ${result.is_protected ? 'YES' : 'NO'}`);
  console.log('=====================================================');
  process.exit(0);
} catch (err) {
  console.error('✗ ERROR CREATING BACKUP:', err.message);
  process.exit(1);
}
