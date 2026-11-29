const path = require('path');
const os = require('os');
require('dotenv').config();

const ROOT_DIR = path.resolve(__dirname, '../../');
const IS_VERCEL = !!process.env.VERCEL;
const STORAGE_DIR = IS_VERCEL 
  ? path.resolve(os.tmpdir(), 'balaji_storage')
  : path.resolve(ROOT_DIR, 'backend/storage');

module.exports = {
  PORT: process.env.PORT || 4000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  JWT_SECRET: process.env.JWT_SECRET || 'balaji_garments_ultra_secure_jwt_secret_key_2026',
  JWT_EXPIRES_IN: '7d',
  
  // Geofence Defaults
  SHOP_LATITUDE: parseFloat(process.env.SHOP_LATITUDE || '28.6507'),
  SHOP_LONGITUDE: parseFloat(process.env.SHOP_LONGITUDE || '77.2334'),
  SHOP_GEOFENCE_RADIUS_METERS: parseInt(process.env.SHOP_GEOFENCE_RADIUS_METERS || '100', 10),

  // File Paths
  ROOT_DIR,
  STORAGE_DIR,
  DB_PATH: path.resolve(STORAGE_DIR, 'balaji_garments.sqlite'),
  BACKUP_DIR: path.resolve(STORAGE_DIR, 'backups'),
  UPLOAD_DIR: path.resolve(STORAGE_DIR, 'uploads'),
  EXPORT_DIR: path.resolve(STORAGE_DIR, 'exports'),

  // Supabase Cloud Configuration
  SUPABASE_URL: process.env.SUPABASE_URL || 'https://idtnqreyychxlzpmdijr.supabase.co',
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlkdG5xcmV5eWNoeGx6cG1kaWpyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTEyOTE5NTAsImV4cCI6MjEwNjg2Nzk1MH0.BUnmxd627eV9VXBDhwQwTz5LxMG0Etd5cFAS-UIzvjQ'
};
