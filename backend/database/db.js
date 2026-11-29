const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const config = require('../config');

// Ensure necessary storage directories exist
[config.STORAGE_DIR, config.BACKUP_DIR, config.UPLOAD_DIR, config.EXPORT_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

let dbInstance = null;

function getDb() {
  if (!dbInstance) {
    dbInstance = new DatabaseSync(config.DB_PATH);
    dbInstance.exec('PRAGMA foreign_keys = ON;');
    dbInstance.exec('PRAGMA journal_mode = WAL;');
    initSchema(dbInstance);
  }
  return dbInstance;
}

function initSchema(db) {
  const schemaPath = path.resolve(__dirname, 'schema.sql');
  if (fs.existsSync(schemaPath)) {
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    db.exec(schemaSql);
  }
}

function queryAll(sql, params = []) {
  const db = getDb();
  const stmt = db.prepare(sql);
  return stmt.all(...params);
}

function queryOne(sql, params = []) {
  const db = getDb();
  const stmt = db.prepare(sql);
  const rows = stmt.all(...params);
  return rows.length > 0 ? rows[0] : null;
}

function execute(sql, params = []) {
  const db = getDb();
  const stmt = db.prepare(sql);
  return stmt.run(...params);
}

function exec(sql) {
  const db = getDb();
  return db.exec(sql);
}

function runIntegrityCheck() {
  const db = getDb();
  const rows = db.prepare('PRAGMA integrity_check;').all();
  if (rows && rows.length > 0) {
    const result = Object.values(rows[0])[0];
    return { ok: result === 'ok', details: rows };
  }
  return { ok: false, details: 'Unknown integrity check response' };
}

module.exports = {
  getDb,
  queryAll,
  queryOne,
  execute,
  exec,
  runIntegrityCheck,
  DB_PATH: config.DB_PATH
};
