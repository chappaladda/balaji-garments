const express = require('express');
const cors = require('cors');
const path = require('path');
const os = require('os');
const config = require('./backend/config');
const apiRoutes = require('./backend/routes');
const errorHandler = require('./backend/middleware/error');
const db = require('./backend/database/db');

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '20mb' })); // Support base64 camera selfies
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// Static Asset Serving
app.use('/uploads', express.static(config.UPLOAD_DIR));
app.use(express.static(path.resolve(__dirname, 'frontend')));

// API Routes
app.use('/api', apiRoutes);

// Dedicated Admin and Staff Portal Direct Endpoints
app.get(['/', '/admin', '/admin.html'], (req, res) => {
  res.sendFile(path.resolve(__dirname, 'frontend/admin.html'));
});

app.get(['/staff', '/staff.html'], (req, res) => {
  res.sendFile(path.resolve(__dirname, 'frontend/staff.html'));
});

// Fallback to SPA Admin Portal for all non-API GET requests
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api')) {
    const adminPath = path.resolve(__dirname, 'frontend/admin.html');
    if (require('fs').existsSync(adminPath)) {
      return res.sendFile(adminPath);
    }
  }
  next();
});

// Central Error Handler
app.use(errorHandler);

// Helper to get local network IP for mobile device access
function getLocalNetworkIp() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

// Start Server
if (require.main === module) {
  // Ensure DB initialized
  db.getDb();

  const server = app.listen(config.PORT, '0.0.0.0', () => {
    const localIp = getLocalNetworkIp();
    console.log('====================================================');
    console.log('   BALAJI GARMENTS BUSINESS MANAGEMENT SYSTEM');
    console.log('====================================================');
    console.log(`✓ Server running in ${config.NODE_ENV} mode`);
    console.log(`✓ Local Access (PC/Laptop): http://localhost:${config.PORT}`);
    console.log(`✓ Mobile Access (Android/iOS): http://${localIp}:${config.PORT}`);
    console.log(`✓ Database: SQLite (WAL Mode) @ ${config.DB_PATH}`);
    console.log(`✓ Geofencing Engine: Active (Radius: ${config.SHOP_GEOFENCE_RADIUS_METERS}m)`);
    console.log('====================================================');
  });

  // Graceful shutdown
  process.on('SIGINT', () => {
    console.log('\nClosing Balaji Garments Server...');
    server.close(() => {
      console.log('Server shut down cleanly.');
      process.exit(0);
    });
  });
}

module.exports = app;
