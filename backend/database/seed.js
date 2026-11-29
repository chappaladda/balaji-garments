const bcrypt = require('bcryptjs');
const db = require('./db');

async function seed() {
  console.log('--- Initializing Balaji Garments Database & Seed Data ---');
  
  // 1. Seed Owner Account if not exists
  const existingOwner = db.queryOne('SELECT * FROM users WHERE username = ?', ['admin']);
  if (!existingOwner) {
    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync('admin123', salt);
    db.execute(`
      INSERT INTO users (username, password_hash, full_name, email, phone, role, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, ['admin', passwordHash, 'Kanhaiya Sharma (Owner)', 'owner@balajigarments.com', '9876543210', 'owner', 1]);
    console.log('✓ Created default Owner Account: username: "admin", password: "admin123"');
  } else {
    console.log('✓ Owner Account already exists.');
  }

  // 2. Seed Default Shop Settings
  const existingSettings = db.queryOne('SELECT * FROM shop_settings WHERE id = 1');
  if (!existingSettings) {
    db.execute(`
      INSERT INTO shop_settings (id, shop_name, tagline, address, phone, email, gst_number, latitude, longitude, geofence_radius, opening_time, closing_time)
      VALUES (1, 'Balaji Garments', 'Premium Menswear, Sarees & Ethnic Clothing', 'Shop #12-14, Main Market, Balaji Garments Complex, Delhi', '+91 98765 43210', 'contact@balajigarments.com', '07AAAAA1234A1Z5', 28.6507, 77.2334, 150, '09:30', '21:30')
    `);
    console.log('✓ Seeded Shop Configuration & Geofence GPS (Lat: 28.6507, Lng: 77.2334, Radius: 150m)');
  } else {
    console.log('✓ Shop Settings already exist.');
  }

  // 3. Seed Sample Employees
  const empCount = db.queryOne('SELECT COUNT(*) as count FROM employees');
  if (empCount.count === 0) {
    const employees = [
      {
        code: 'BG-101',
        name: 'Rahul Verma',
        phone: '9811223344',
        email: 'rahul@balajigarments.com',
        designation: 'Senior Sales Executive',
        department: 'Menswear',
        joining: '2025-01-15',
        type: 'monthly',
        basic: 22000,
        daily: 0,
        shift_start: '09:30',
        shift_end: '20:30'
      },
      {
        code: 'BG-102',
        name: 'Pooja Sharma',
        phone: '9822334455',
        email: 'pooja@balajigarments.com',
        designation: 'Floor Cashier & Billing',
        department: 'Billing Counter',
        joining: '2025-02-01',
        type: 'monthly',
        basic: 18000,
        daily: 0,
        shift_start: '10:00',
        shift_end: '21:00'
      },
      {
        code: 'BG-103',
        name: 'Amit Kumar',
        phone: '9833445566',
        email: 'amit@balajigarments.com',
        designation: 'Master Tailor & Alterations',
        department: 'Tailoring',
        joining: '2025-03-10',
        type: 'daily',
        basic: 0,
        daily: 850,
        shift_start: '10:00',
        shift_end: '20:00'
      },
      {
        code: 'BG-104',
        name: 'Sunil Meena',
        phone: '9844556677',
        email: 'sunil@balajigarments.com',
        designation: 'Inventory & Stock Supervisor',
        department: 'Warehouse',
        joining: '2025-04-01',
        type: 'monthly',
        basic: 20000,
        daily: 0,
        shift_start: '09:30',
        shift_end: '20:00'
      }
    ];

    for (const emp of employees) {
      db.execute(`
        INSERT INTO employees (emp_code, full_name, phone, email, designation, department, joining_date, salary_type, basic_salary, daily_rate, shift_start, shift_end, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
      `, [emp.code, emp.name, emp.phone, emp.email, emp.designation, emp.department, emp.joining, emp.type, emp.basic, emp.daily, emp.shift_start, emp.shift_end]);
    }
    console.log(`✓ Seeded ${employees.length} initial employees.`);

    // 4. Seed Today and Yesterday's Attendance for Demo
    const today = new Date().toISOString().split('T')[0];
    const yesterdayDate = new Date(Date.now() - 86400000);
    const yesterday = yesterdayDate.toISOString().split('T')[0];

    // Employee 1: Present today
    db.execute(`
      INSERT OR IGNORE INTO attendance (employee_id, date, check_in_time, check_in_lat, check_in_lng, check_in_distance, status, work_hours, remarks)
      VALUES (1, ?, '09:35', 28.6508, 77.2335, 15.2, 'present', 0, 'On-time check-in via GPS')
    `, [today]);

    // Employee 2: Present today
    db.execute(`
      INSERT OR IGNORE INTO attendance (employee_id, date, check_in_time, check_in_lat, check_in_lng, check_in_distance, status, work_hours, remarks)
      VALUES (2, ?, '09:58', 28.6507, 77.2334, 5.0, 'present', 0, 'Verified inside shop')
    `, [today]);

    // Yesterday full attendance
    db.execute(`
      INSERT OR IGNORE INTO attendance (employee_id, date, check_in_time, check_in_lat, check_in_lng, check_in_distance, check_out_time, check_out_lat, check_out_lng, check_out_distance, status, work_hours, remarks)
      VALUES (1, ?, '09:30', 28.6507, 77.2334, 4.0, '20:30', 28.6507, 77.2334, 6.0, 'present', 11.0, 'Full day completed')
    `, [yesterday]);

    db.execute(`
      INSERT OR IGNORE INTO attendance (employee_id, date, check_in_time, check_in_lat, check_in_lng, check_in_distance, check_out_time, check_out_lat, check_out_lng, check_out_distance, status, work_hours, remarks)
      VALUES (2, ?, '10:00', 28.6507, 77.2334, 8.0, '21:00', 28.6507, 77.2334, 7.5, 'present', 11.0, 'Full day completed')
    `, [yesterday]);

    db.execute(`
      INSERT OR IGNORE INTO attendance (employee_id, date, check_in_time, check_in_lat, check_in_lng, check_in_distance, check_out_time, check_out_lat, check_out_lng, check_out_distance, status, work_hours, remarks)
      VALUES (3, ?, '10:15', 28.6506, 77.2333, 20.0, '15:15', 28.6506, 77.2333, 22.0, 'half_day', 5.0, 'Half-day requested')
    `, [yesterday]);

    console.log('✓ Seeded realistic attendance records.');

    // 5. Seed sample salary advance
    db.execute(`
      INSERT INTO salary_advances (employee_id, amount, advance_date, reason, status)
      VALUES (1, 2500, ?, 'Festival advance purchase', 'pending')
    `, [today]);
    console.log('✓ Seeded sample salary advance record.');
  }

  // 6. Seed categories for future-ready inventory
  const catCount = db.queryOne('SELECT COUNT(*) as count FROM categories');
  if (catCount.count === 0) {
    const cats = ['Formal Shirts', 'Denim Jeans', 'Traditional Kurta Sets', 'Suiting & Blazers', 'T-Shirts & Polos', 'Kids Ethnic'];
    for (const cat of cats) {
      db.execute('INSERT OR IGNORE INTO categories (name) VALUES (?)', [cat]);
    }
    console.log('✓ Seeded future-ready apparel categories.');
  }

  console.log('=== Database Initialization & Seeding Complete ===');
}

if (require.main === module) {
  seed();
}

module.exports = seed;
