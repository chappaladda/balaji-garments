-- Balaji Garments Management System Database Schema (SQLite)
PRAGMA foreign_keys = ON;

-- 1. Users & Authentication
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'staff')) DEFAULT 'staff',
    employee_id INTEGER REFERENCES employees(id) ON DELETE SET NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. Shop Configuration & GPS Geofence
CREATE TABLE IF NOT EXISTS shop_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shop_name TEXT NOT NULL DEFAULT 'Balaji Garments',
    tagline TEXT DEFAULT 'Exclusive Menswear, Womenswear & Kidswear',
    address TEXT DEFAULT 'Main Market, Balaji Garments Complex',
    phone TEXT DEFAULT '+91 98765 43210',
    email TEXT DEFAULT 'contact@balajigarments.com',
    gst_number TEXT DEFAULT '08AAAAA0000A1Z5',
    latitude REAL NOT NULL DEFAULT 28.6507,
    longitude REAL NOT NULL DEFAULT 77.2334,
    geofence_radius INTEGER NOT NULL DEFAULT 100, -- in meters
    opening_time TEXT DEFAULT '09:30',
    closing_time TEXT DEFAULT '21:30',
    currency_symbol TEXT DEFAULT '₹',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 3. Employees Management
CREATE TABLE IF NOT EXISTS employees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    emp_code TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    phone TEXT UNIQUE NOT NULL,
    email TEXT,
    address TEXT,
    designation TEXT NOT NULL, -- e.g., 'Store Manager', 'Sales Executive', 'Tailor', 'Cashier'
    department TEXT DEFAULT 'Sales',
    joining_date DATE NOT NULL,
    salary_type TEXT NOT NULL CHECK (salary_type IN ('monthly', 'daily')) DEFAULT 'monthly',
    basic_salary REAL NOT NULL DEFAULT 0.0,
    daily_rate REAL DEFAULT 0.0,
    shift_start TEXT DEFAULT '10:00',
    shift_end TEXT DEFAULT '20:00',
    status TEXT NOT NULL CHECK (status IN ('active', 'inactive')) DEFAULT 'active',
    avatar_url TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 4. Attendance with Geolocation & Selfie Verification
CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    date DATE NOT NULL,
    check_in_time TEXT,
    check_in_lat REAL,
    check_in_lng REAL,
    check_in_distance REAL, -- distance in meters from shop
    check_in_selfie TEXT,   -- file path or base64 data
    check_out_time TEXT,
    check_out_lat REAL,
    check_out_lng REAL,
    check_out_distance REAL,
    check_out_selfie TEXT,
    status TEXT NOT NULL CHECK (status IN ('present', 'half_day', 'late', 'absent')) DEFAULT 'present',
    work_hours REAL DEFAULT 0.0,
    remarks TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    UNIQUE(employee_id, date) -- Prevents duplicate attendance records for the same day
);

-- 5. Salary Advances / Partial Deductions
CREATE TABLE IF NOT EXISTS salary_advances (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    advance_date DATE NOT NULL,
    reason TEXT,
    status TEXT CHECK (status IN ('pending', 'deducted', 'settled')) DEFAULT 'pending',
    payroll_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
);

-- 6. Payroll Records (Monthly & Periodic)
CREATE TABLE IF NOT EXISTS payrolls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    month INTEGER NOT NULL, -- 1 to 12
    year INTEGER NOT NULL,
    total_days INTEGER NOT NULL,
    present_days REAL NOT NULL DEFAULT 0,
    half_days INTEGER NOT NULL DEFAULT 0,
    absent_days INTEGER NOT NULL DEFAULT 0,
    base_salary REAL NOT NULL,
    earned_salary REAL NOT NULL,
    advances_deducted REAL NOT NULL DEFAULT 0,
    bonus REAL NOT NULL DEFAULT 0,
    net_payable REAL NOT NULL,
    paid_amount REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL CHECK (status IN ('calculated', 'partially_paid', 'paid')) DEFAULT 'calculated',
    payment_date DATE,
    payment_mode TEXT, -- Cash, UPI, Bank Transfer
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    UNIQUE(employee_id, month, year)
);

-- 7. Partial Payment Transactions for Payroll
CREATE TABLE IF NOT EXISTS payroll_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    payroll_id INTEGER NOT NULL,
    employee_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    payment_date DATE NOT NULL,
    payment_mode TEXT NOT NULL DEFAULT 'Cash',
    reference_no TEXT,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (payroll_id) REFERENCES payrolls(id) ON DELETE CASCADE,
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
);

-- 8. Backups Metadata (With Integrity and Deletion Protection)
CREATE TABLE IF NOT EXISTS backups_metadata (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename TEXT UNIQUE NOT NULL,
    file_path TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    sha256_checksum TEXT NOT NULL,
    is_protected INTEGER NOT NULL DEFAULT 1, -- 1 means deletion protected
    integrity_status TEXT DEFAULT 'verified',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- =======================================================
-- FUTURE-READY ARCHITECTURE TABLES (Ready for inventory/POS)
-- =======================================================

CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS suppliers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    company_name TEXT,
    phone TEXT,
    email TEXT,
    gst_number TEXT,
    address TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category_id INTEGER,
    brand TEXT DEFAULT 'Balaji',
    hsn_code TEXT DEFAULT '6203',
    gst_rate REAL DEFAULT 5.0,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS product_variants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    sku TEXT UNIQUE NOT NULL,
    barcode TEXT UNIQUE,
    size TEXT NOT NULL, -- S, M, L, XL, XXL, 32, 34, 36, etc.
    color TEXT NOT NULL, -- Navy, White, Sky Blue, Maroon, etc.
    cost_price REAL NOT NULL DEFAULT 0.0,
    selling_price REAL NOT NULL DEFAULT 0.0,
    stock_quantity INTEGER NOT NULL DEFAULT 0,
    min_stock_alert INTEGER DEFAULT 5,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT UNIQUE NOT NULL,
    email TEXT,
    address TEXT,
    gst_number TEXT,
    total_spent REAL DEFAULT 0.0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_number TEXT UNIQUE NOT NULL,
    customer_id INTEGER,
    subtotal REAL NOT NULL,
    tax_amount REAL NOT NULL,
    discount REAL DEFAULT 0.0,
    total_amount REAL NOT NULL,
    payment_mode TEXT DEFAULT 'Cash',
    payment_status TEXT CHECK (payment_status IN ('paid', 'pending')) DEFAULT 'paid',
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    variant_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price REAL NOT NULL,
    tax_amount REAL NOT NULL,
    total_price REAL NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE RESTRICT
);
