const db = require('../database/db');

class SettingsService {
  getSettings() {
    let settings = db.queryOne('SELECT * FROM shop_settings WHERE id = 1');
    if (!settings) {
      db.execute(`
        INSERT INTO shop_settings (id, shop_name, tagline, address, phone, email, gst_number, latitude, longitude, geofence_radius, opening_time, closing_time)
        VALUES (1, 'Balaji Garments', 'Exclusive Menswear & Garments', 'Main Market, Balaji Complex, Delhi', '+91 98765 43210', 'contact@balajigarments.com', '07AAAAA1234A1Z5', 28.6507, 77.2334, 150, '09:30', '21:30')
      `);
      settings = db.queryOne('SELECT * FROM shop_settings WHERE id = 1');
    }
    return settings;
  }

  updateSettings(data) {
    const existing = this.getSettings();

    db.execute(`
      UPDATE shop_settings SET
        shop_name = ?,
        tagline = ?,
        address = ?,
        phone = ?,
        email = ?,
        gst_number = ?,
        latitude = ?,
        longitude = ?,
        geofence_radius = ?,
        opening_time = ?,
        closing_time = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = 1
    `, [
      data.shop_name !== undefined ? data.shop_name : existing.shop_name,
      data.tagline !== undefined ? data.tagline : existing.tagline,
      data.address !== undefined ? data.address : existing.address,
      data.phone !== undefined ? data.phone : existing.phone,
      data.email !== undefined ? data.email : existing.email,
      data.gst_number !== undefined ? data.gst_number : existing.gst_number,
      data.latitude !== undefined ? parseFloat(data.latitude) : existing.latitude,
      data.longitude !== undefined ? parseFloat(data.longitude) : existing.longitude,
      data.geofence_radius !== undefined ? parseInt(data.geofence_radius, 10) : existing.geofence_radius,
      data.opening_time !== undefined ? data.opening_time : existing.opening_time,
      data.closing_time !== undefined ? data.closing_time : existing.closing_time
    ]);

    return this.getSettings();
  }
}

module.exports = new SettingsService();
