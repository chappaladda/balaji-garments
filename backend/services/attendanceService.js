const db = require('../database/db');
const { saveBase64Image } = require('../middleware/upload');
const supabaseService = require('./supabaseService');

// Haversine formula to calculate distance in meters
function calculateDistanceInMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth radius in meters
  const toRad = deg => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c * 10) / 10; // Rounded to 1 decimal place
}

class AttendanceService {
  getShopSettings() {
    let settings = db.queryOne('SELECT * FROM shop_settings WHERE id = 1');
    if (!settings) {
      settings = {
        latitude: 28.6507,
        longitude: 77.2334,
        geofence_radius: 100,
        shop_name: 'Balaji Garments'
      };
    }
    return settings;
  }

  async checkIn({ employee_id, latitude, longitude, selfie_base64, remarks }) {
    const today = new Date().toISOString().split('T')[0];
    const currentTime = new Date().toTimeString().split(' ')[0].substring(0, 5); // HH:MM

    // 1. Verify employee exists and is active
    const employee = db.queryOne('SELECT * FROM employees WHERE id = ?', [employee_id]);
    if (!employee) {
      throw new Error('Employee not found.');
    }
    if (employee.status !== 'active') {
      throw new Error(`Employee ${employee.full_name} is marked inactive. Cannot check in.`);
    }

    // 2. Prevent duplicate check-in for the same day
    const existing = db.queryOne('SELECT * FROM attendance WHERE employee_id = ? AND date = ?', [employee_id, today]);
    if (existing && existing.check_in_time) {
      throw new Error(`Duplicate Check-in: ${employee.full_name} is already checked in today at ${existing.check_in_time}.`);
    }

    // 3. Verify GPS distance against shop geofence
    const shop = this.getShopSettings();
    const distanceMeters = calculateDistanceInMeters(
      shop.latitude,
      shop.longitude,
      parseFloat(latitude),
      parseFloat(longitude)
    );

    if (distanceMeters > shop.geofence_radius) {
      throw new Error(`GPS Geofence Violation: You are ${distanceMeters}m away from ${shop.shop_name}. Maximum allowed distance is ${shop.geofence_radius}m.`);
    }

    // 4. Save selfie if provided
    let selfiePath = null;
    if (selfie_base64) {
      selfiePath = saveBase64Image(selfie_base64, `checkin-emp${employee_id}`);
    }

    // 5. Determine initial status based on shift start
    let status = 'present';
    if (employee.shift_start) {
      const [shiftH, shiftM] = employee.shift_start.split(':').map(Number);
      const [currH, currM] = currentTime.split(':').map(Number);
      const shiftMinutes = shiftH * 60 + shiftM;
      const currentMinutes = currH * 60 + currM;
      if (currentMinutes > shiftMinutes + 30) {
        status = 'late';
      }
    }

    // 6. Record or update check-in
    if (existing) {
      db.execute(`
        UPDATE attendance SET
          check_in_time = ?,
          check_in_lat = ?,
          check_in_lng = ?,
          check_in_distance = ?,
          check_in_selfie = COALESCE(?, check_in_selfie),
          status = ?,
          remarks = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [currentTime, latitude, longitude, distanceMeters, selfiePath, status, remarks || 'GPS Verified Check-in', existing.id]);
    } else {
      db.execute(`
        INSERT INTO attendance (
          employee_id, date, check_in_time, check_in_lat, check_in_lng,
          check_in_distance, check_in_selfie, status, remarks
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [employee_id, today, currentTime, latitude, longitude, distanceMeters, selfiePath, status, remarks || 'GPS Verified Check-in']);
    }

    // Cloud-First: Live sync attendance check-in to Supabase Cloud
    supabaseService.upsert('attendance', {
      employee_id,
      date: today,
      check_in_time: currentTime,
      check_in_lat: latitude,
      check_in_lng: longitude,
      check_in_distance: distanceMeters,
      check_in_selfie: selfiePath,
      status: status,
      remarks: remarks || 'GPS Verified Check-in'
    }).catch(() => {});

    return {
      success: true,
      employee_name: employee.full_name,
      check_in_time: currentTime,
      distance_meters: distanceMeters,
      status: status,
      selfie_url: selfiePath
    };
  }

  async checkOut({ employee_id, latitude, longitude, selfie_base64, remarks }) {
    const today = new Date().toISOString().split('T')[0];
    const currentTime = new Date().toTimeString().split(' ')[0].substring(0, 5); // HH:MM

    const employee = db.queryOne('SELECT * FROM employees WHERE id = ?', [employee_id]);
    if (!employee) throw new Error('Employee not found.');

    const attendance = db.queryOne('SELECT * FROM attendance WHERE employee_id = ? AND date = ?', [employee_id, today]);
    if (!attendance || !attendance.check_in_time) {
      throw new Error(`Cannot Check-out: No check-in record found for ${employee.full_name} today.`);
    }

    if (attendance.check_out_time) {
      throw new Error(`Already Checked-out: ${employee.full_name} already checked out today at ${attendance.check_out_time}.`);
    }

    // Verify shop distance
    const shop = this.getShopSettings();
    const distanceMeters = calculateDistanceInMeters(
      shop.latitude,
      shop.longitude,
      parseFloat(latitude),
      parseFloat(longitude)
    );

    if (distanceMeters > shop.geofence_radius) {
      throw new Error(`GPS Geofence Violation: You are ${distanceMeters}m away from ${shop.shop_name}. Maximum allowed distance is ${shop.geofence_radius}m.`);
    }

    // Save check-out selfie if provided
    let selfiePath = null;
    if (selfie_base64) {
      selfiePath = saveBase64Image(selfie_base64, `checkout-emp${employee_id}`);
    }

    // Calculate work hours
    const [inH, inM] = attendance.check_in_time.split(':').map(Number);
    const [outH, outM] = currentTime.split(':').map(Number);
    let workMinutes = (outH * 60 + outM) - (inH * 60 + inM);
    if (workMinutes < 0) workMinutes = 0;
    const workHours = Math.round((workMinutes / 60) * 10) / 10;

    let finalStatus = attendance.status;
    if (workHours < 4) {
      finalStatus = 'half_day';
    } else if (attendance.status !== 'late') {
      finalStatus = 'present';
    }

    db.execute(`
      UPDATE attendance SET
        check_out_time = ?,
        check_out_lat = ?,
        check_out_lng = ?,
        check_out_distance = ?,
        check_out_selfie = COALESCE(?, check_out_selfie),
        work_hours = ?,
        status = ?,
        remarks = COALESCE(?, remarks),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [currentTime, latitude, longitude, distanceMeters, selfiePath, workHours, finalStatus, remarks, attendance.id]);

    // Cloud-First: Live sync attendance check-out to Supabase Cloud
    supabaseService.upsert('attendance', {
      id: attendance.id,
      employee_id,
      date: today,
      check_in_time: attendance.check_in_time,
      check_out_time: currentTime,
      check_out_lat: latitude,
      check_out_lng: longitude,
      check_out_distance: distanceMeters,
      check_out_selfie: selfiePath,
      work_hours: workHours,
      status: finalStatus
    }).catch(() => {});

    return {
      success: true,
      employee_name: employee.full_name,
      check_out_time: currentTime,
      work_hours: workHours,
      status: finalStatus,
      selfie_url: selfiePath
    };
  }

  getTodayRecords() {
    const today = new Date().toISOString().split('T')[0];
    return db.queryAll(`
      SELECT 
        e.id as employee_id,
        e.emp_code,
        e.full_name,
        e.designation,
        e.department,
        e.shift_start,
        e.shift_end,
        a.id as attendance_id,
        a.date,
        a.check_in_time,
        a.check_in_distance,
        a.check_in_selfie,
        a.check_out_time,
        a.check_out_distance,
        a.check_out_selfie,
        COALESCE(a.status, 'absent') as status,
        COALESCE(a.work_hours, 0) as work_hours,
        a.remarks
      FROM employees e
      LEFT JOIN attendance a ON e.id = a.employee_id AND a.date = ?
      WHERE e.status = 'active'
      ORDER BY e.full_name ASC
    `, [today]);
  }

  getAttendanceHistory({ employee_id, startDate, endDate, month, year }) {
    let sql = `
      SELECT 
        a.*,
        e.emp_code,
        e.full_name,
        e.designation
      FROM attendance a
      JOIN employees e ON a.employee_id = e.id
      WHERE 1=1
    `;
    const params = [];

    if (employee_id) {
      sql += ' AND a.employee_id = ?';
      params.push(employee_id);
    }

    if (startDate && endDate) {
      sql += ' AND a.date BETWEEN ? AND ?';
      params.push(startDate, endDate);
    } else if (month && year) {
      const padMonth = String(month).padStart(2, '0');
      sql += " AND strftime('%Y-%m', a.date) = ?";
      params.push(`${year}-${padMonth}`);
    }

    sql += ' ORDER BY a.date DESC, a.check_in_time DESC';
    return db.queryAll(sql, params);
  }

  recordManualAttendance({ employee_id, date, status, check_in_time, check_out_time, work_hours, remarks }) {
    const existing = db.queryOne('SELECT id FROM attendance WHERE employee_id = ? AND date = ?', [employee_id, date]);
    
    if (existing) {
      db.execute(`
        UPDATE attendance SET
          status = ?,
          check_in_time = ?,
          check_out_time = ?,
          work_hours = ?,
          remarks = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [status, check_in_time || null, check_out_time || null, work_hours || 0, remarks || 'Manual entry by Owner', existing.id]);
    } else {
      db.execute(`
        INSERT INTO attendance (
          employee_id, date, status, check_in_time, check_out_time, work_hours, remarks
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [employee_id, date, status, check_in_time || null, check_out_time || null, work_hours || 0, remarks || 'Manual entry by Owner']);
    }
    return { success: true };
  }
}

module.exports = new AttendanceService();
