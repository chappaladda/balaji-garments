-- ======================================================================
-- BALAJI GARMENTS POSTGRESQL SCHEMA FOR SUPABASE
-- Project: https://idtnqreyychxlzpmdijr.supabase.co
-- Run this in Supabase Dashboard > SQL Editor to initialize all tables
-- ======================================================================

-- Enable pgcrypto for secure bcrypt password hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 0. Users & Admin Authentication
CREATE TABLE IF NOT EXISTS public.users (
    id SERIAL PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'staff')) DEFAULT 'staff',
    employee_id INTEGER,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 1. Shop Configuration & GPS Geofence
CREATE TABLE IF NOT EXISTS public.shop_settings (
    id SERIAL PRIMARY KEY,
    shop_name TEXT NOT NULL DEFAULT 'Balaji Garments',
    tagline TEXT DEFAULT 'Exclusive Menswear, Womenswear & Kidswear',
    address TEXT DEFAULT 'Main Market, Balaji Garments Complex, Delhi',
    phone TEXT DEFAULT '+91 98765 43210',
    email TEXT DEFAULT 'contact@balajigarments.com',
    gst_number TEXT DEFAULT '07AAAAA1234A1Z5',
    latitude DOUBLE PRECISION NOT NULL DEFAULT 28.663558,
    longitude DOUBLE PRECISION NOT NULL DEFAULT 77.042126,
    geofence_radius INTEGER NOT NULL DEFAULT 150, -- in meters
    opening_time TEXT DEFAULT '09:30',
    closing_time TEXT DEFAULT '21:30',
    currency_symbol TEXT DEFAULT '₹',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Employees Management
CREATE TABLE IF NOT EXISTS public.employees (
    id SERIAL PRIMARY KEY,
    emp_code TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    phone TEXT UNIQUE NOT NULL,
    email TEXT,
    address TEXT,
    designation TEXT NOT NULL,
    department TEXT DEFAULT 'Sales',
    joining_date DATE NOT NULL,
    salary_type TEXT NOT NULL CHECK (salary_type IN ('monthly', 'daily')) DEFAULT 'monthly',
    basic_salary NUMERIC NOT NULL DEFAULT 0.0,
    daily_rate NUMERIC DEFAULT 0.0,
    shift_start TEXT DEFAULT '09:30',
    shift_end TEXT DEFAULT '20:30',
    status TEXT NOT NULL CHECK (status IN ('active', 'inactive')) DEFAULT 'active',
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Attendance with Geolocation & Selfie Verification
CREATE TABLE IF NOT EXISTS public.attendance (
    id SERIAL PRIMARY KEY,
    employee_id INTEGER REFERENCES public.employees(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    check_in_time TEXT,
    check_in_lat DOUBLE PRECISION,
    check_in_lng DOUBLE PRECISION,
    check_in_distance DOUBLE PRECISION,
    check_in_selfie TEXT,
    check_out_time TEXT,
    check_out_lat DOUBLE PRECISION,
    check_out_lng DOUBLE PRECISION,
    check_out_distance DOUBLE PRECISION,
    check_out_selfie TEXT,
    status TEXT NOT NULL CHECK (status IN ('present', 'half_day', 'late', 'absent')) DEFAULT 'present',
    work_hours NUMERIC DEFAULT 0.0,
    remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(employee_id, date)
);

-- 4. Salary Advances / Partial Deductions
CREATE TABLE IF NOT EXISTS public.salary_advances (
    id SERIAL PRIMARY KEY,
    employee_id INTEGER REFERENCES public.employees(id) ON DELETE CASCADE,
    amount NUMERIC NOT NULL,
    advance_date DATE NOT NULL,
    reason TEXT,
    status TEXT CHECK (status IN ('pending', 'deducted', 'settled')) DEFAULT 'pending',
    payroll_id INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Payroll Records
CREATE TABLE IF NOT EXISTS public.payrolls (
    id SERIAL PRIMARY KEY,
    employee_id INTEGER REFERENCES public.employees(id) ON DELETE CASCADE,
    month INTEGER NOT NULL,
    year INTEGER NOT NULL,
    total_days INTEGER NOT NULL,
    present_days NUMERIC NOT NULL DEFAULT 0,
    half_days INTEGER NOT NULL DEFAULT 0,
    absent_days INTEGER NOT NULL DEFAULT 0,
    base_salary NUMERIC NOT NULL,
    earned_salary NUMERIC NOT NULL,
    advances_deducted NUMERIC NOT NULL DEFAULT 0,
    bonus NUMERIC NOT NULL DEFAULT 0,
    net_payable NUMERIC NOT NULL,
    paid_amount NUMERIC NOT NULL DEFAULT 0,
    status TEXT NOT NULL CHECK (status IN ('calculated', 'partially_paid', 'paid')) DEFAULT 'calculated',
    payment_date DATE,
    payment_mode TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(employee_id, month, year)
);

-- 6. Enable Row Level Security (RLS) for Supabase Security Best Practices
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_advances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payrolls ENABLE ROW LEVEL SECURITY;

-- Allow full read/write access for authenticated API service
CREATE POLICY "Enable all for users" ON public.users FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all for shop_settings" ON public.shop_settings FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all for employees" ON public.employees FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all for attendance" ON public.attendance FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all for salary_advances" ON public.salary_advances FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all for payrolls" ON public.payrolls FOR ALL USING (true) WITH CHECK (true);

-- 7. Seed Default Admin User if not exists (Uses bcrypt encryption via pgcrypto)
INSERT INTO public.users (username, password_hash, full_name, role)
VALUES ('adminbalajisumit', crypt('Kannu@1984!@#', gen_salt('bf')), 'Sumit (Owner)', 'owner')
ON CONFLICT (username) DO UPDATE
SET password_hash = crypt('Kannu@1984!@#', gen_salt('bf'));
