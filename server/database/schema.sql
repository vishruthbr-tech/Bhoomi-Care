-- Smart Soil – Soil Testing Appointment & Soil Health Management Portal
-- Idempotent PostgreSQL Schema (safe to re-run without dropping existing tables/data)

-- 1. Users (Core authentication & RBAC)
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  phone VARCHAR(20) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL CHECK (char_length(password_hash) >= 20),
  role VARCHAR(20) NOT NULL CHECK (role IN ('farmer', 'lab', 'admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Farmers (1:1 profile extension for users with role = 'farmer')
CREATE TABLE IF NOT EXISTS farmers (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  village VARCHAR(100),
  district VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  pincode VARCHAR(15),
  preferred_language VARCHAR(30) NOT NULL DEFAULT 'en',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Farms (1:N farm plots owned by a farmer)
CREATE TABLE IF NOT EXISTS farms (
  id SERIAL PRIMARY KEY,
  farmer_id INTEGER NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
  farm_name VARCHAR(120) NOT NULL,
  area_acres NUMERIC(8,2) NOT NULL CHECK (area_acres > 0),
  village VARCHAR(100),
  district VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  soil_type VARCHAR(60) NOT NULL DEFAULT 'Loamy'
    CHECK (soil_type IN ('Alluvial', 'Black', 'Red', 'Laterite', 'Sandy', 'Loamy', 'Clay', 'Other')),
  irrigation_type VARCHAR(60) NOT NULL DEFAULT 'Rainfed'
    CHECK (irrigation_type IN ('Rainfed', 'Canal', 'Borewell', 'Drip', 'Sprinkler', 'Other')),
  previous_crop VARCHAR(80),
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (farmer_id, farm_name)
);

-- 4. Laboratories (1:1 extension for users with role = 'lab')
CREATE TABLE IF NOT EXISTS laboratories (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  lab_name VARCHAR(150) NOT NULL,
  license_number VARCHAR(80) NOT NULL UNIQUE,
  accreditation_doc_url TEXT,
  address TEXT NOT NULL,
  district VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  contact_phone VARCHAR(20) NOT NULL,
  daily_capacity INTEGER NOT NULL DEFAULT 15 CHECK (daily_capacity > 0),
  base_fee NUMERIC(10,2) NOT NULL DEFAULT 250.00 CHECK (base_fee >= 0),
  verification_status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'approved', 'rejected', 'suspended')),
  rejection_reason TEXT,
  verified_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE laboratories
  ADD COLUMN IF NOT EXISTS latitude NUMERIC(9,6),
  ADD COLUMN IF NOT EXISTS longitude NUMERIC(9,6),
  ADD COLUMN IF NOT EXISTS services_offered JSONB NOT NULL DEFAULT '["Basic NPK + pH", "Complete Soil Health", "Micronutrient Panel"]'::jsonb,
  ADD COLUMN IF NOT EXISTS available_time_slots JSONB NOT NULL DEFAULT '["09:00 AM - 11:00 AM", "11:00 AM - 01:00 PM", "02:00 PM - 04:00 PM", "04:00 PM - 06:00 PM"]'::jsonb,
  ADD COLUMN IF NOT EXISTS available_weekdays JSONB NOT NULL DEFAULT '[1, 2, 3, 4, 5, 6]'::jsonb,
  ADD COLUMN IF NOT EXISTS unavailable_dates JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 5. Appointments (Connects Farmers, Farms, and Laboratories)
CREATE TABLE IF NOT EXISTS appointments (
  id SERIAL PRIMARY KEY,
  booking_code VARCHAR(30) NOT NULL UNIQUE,
  farmer_id INTEGER NOT NULL REFERENCES farmers(id) ON DELETE RESTRICT,
  farm_id INTEGER NOT NULL REFERENCES farms(id) ON DELETE RESTRICT,
  lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE RESTRICT,
  test_package VARCHAR(80) NOT NULL DEFAULT 'Complete Soil Health',
  appointment_date DATE NOT NULL,
  time_slot VARCHAR(30) NOT NULL,
  collection_type VARCHAR(20) NOT NULL
    CHECK (collection_type IN ('drop_off', 'field_pickup')),
  pickup_address TEXT,
  status VARCHAR(25) NOT NULL DEFAULT 'pending'
    CHECK (status IN (
      'pending',
      'confirmed',
      'sample_collected',
      'testing',
      'report_ready',
      'completed',
      'cancelled',
      'rejected'
    )),
  status_reason TEXT,
  total_fee NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (total_fee >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Soil Samples (1:1 sample lifecycle tracking per appointment)
CREATE TABLE IF NOT EXISTS soil_samples (
  id SERIAL PRIMARY KEY,
  appointment_id INTEGER NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
  sample_code VARCHAR(30) NOT NULL UNIQUE,
  collector_name VARCHAR(120),
  collected_at TIMESTAMPTZ,
  received_at TIMESTAMPTZ,
  sample_condition VARCHAR(25) NOT NULL DEFAULT 'pending'
    CHECK (sample_condition IN ('pending', 'acceptable', 'contaminated', 'insufficient')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE soil_samples
  ADD COLUMN IF NOT EXISTS sample_status VARCHAR(40) NOT NULL DEFAULT 'appointment_confirmed'
    CHECK (sample_status IN (
      'appointment_confirmed',
      'sample_collected',
      'sample_received',
      'testing_in_progress',
      'testing_completed',
      'report_published'
    )),
  ADD COLUMN IF NOT EXISTS qr_payload TEXT;

CREATE TABLE IF NOT EXISTS sample_status_history (
  id SERIAL PRIMARY KEY,
  sample_id INTEGER NOT NULL REFERENCES soil_samples(id) ON DELETE CASCADE,
  status VARCHAR(40) NOT NULL CHECK (status IN (
    'appointment_confirmed',
    'sample_collected',
    'sample_received',
    'testing_in_progress',
    'testing_completed',
    'report_published'
  )),
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sample_history_sample_created ON sample_status_history(sample_id, created_at ASC);

-- 7. Soil Results (1:1 measured chemical & nutrient values per soil sample)
CREATE TABLE IF NOT EXISTS soil_results (
  id SERIAL PRIMARY KEY,
  sample_id INTEGER NOT NULL UNIQUE REFERENCES soil_samples(id) ON DELETE CASCADE,
  tested_by VARCHAR(120),
  ph NUMERIC(4,2) CHECK (ph IS NULL OR (ph >= 0 AND ph <= 14)),
  ec NUMERIC(6,2) CHECK (ec IS NULL OR ec >= 0),
  organic_carbon NUMERIC(5,2) CHECK (organic_carbon IS NULL OR (organic_carbon >= 0 AND organic_carbon <= 100)),
  nitrogen NUMERIC(7,2) CHECK (nitrogen IS NULL OR nitrogen >= 0),
  phosphorus NUMERIC(7,2) CHECK (phosphorus IS NULL OR phosphorus >= 0),
  potassium NUMERIC(7,2) CHECK (potassium IS NULL OR potassium >= 0),
  sulphur NUMERIC(6,2) CHECK (sulphur IS NULL OR sulphur >= 0),
  zinc NUMERIC(6,2) CHECK (zinc IS NULL OR zinc >= 0),
  iron NUMERIC(6,2) CHECK (iron IS NULL OR iron >= 0),
  boron NUMERIC(6,2) CHECK (boron IS NULL OR boron >= 0),
  tested_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE soil_results
  ALTER COLUMN ph DROP NOT NULL,
  ALTER COLUMN ec DROP NOT NULL,
  ALTER COLUMN organic_carbon DROP NOT NULL,
  ALTER COLUMN nitrogen DROP NOT NULL,
  ALTER COLUMN phosphorus DROP NOT NULL,
  ALTER COLUMN potassium DROP NOT NULL;

ALTER TABLE soil_results
  ADD COLUMN IF NOT EXISTS result_status VARCHAR(20) NOT NULL DEFAULT 'draft'
    CHECK (result_status IN ('draft', 'verified', 'published')),
  ADD COLUMN IF NOT EXISTS verified_by VARCHAR(120),
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS additional_parameters JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS soil_result_history (
  id SERIAL PRIMARY KEY,
  result_id INTEGER NOT NULL REFERENCES soil_results(id) ON DELETE CASCADE,
  action VARCHAR(30) NOT NULL CHECK (action IN ('draft_saved', 'verified', 'published')),
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  staff_name VARCHAR(120),
  snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_result_history_result_created ON soil_result_history(result_id, created_at DESC);

-- 8. Soil Reports (Published Soil Health Card per appointment/result)
CREATE TABLE IF NOT EXISTS soil_reports (
  id SERIAL PRIMARY KEY,
  report_code VARCHAR(30) NOT NULL UNIQUE,
  appointment_id INTEGER NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE RESTRICT,
  result_id INTEGER NOT NULL UNIQUE REFERENCES soil_results(id) ON DELETE RESTRICT,
  farm_id INTEGER NOT NULL REFERENCES farms(id) ON DELETE RESTRICT,
  lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE RESTRICT,
  health_score INTEGER NOT NULL CHECK (health_score >= 0 AND health_score <= 100),
  overall_status VARCHAR(20) NOT NULL CHECK (overall_status IN ('poor', 'moderate', 'good', 'optimal')),
  lab_remarks TEXT,
  report_pdf_url TEXT,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Crop Recommendations (1:N suitable crops linked to a soil report)
CREATE TABLE IF NOT EXISTS crop_recommendations (
  id SERIAL PRIMARY KEY,
  report_id INTEGER NOT NULL REFERENCES soil_reports(id) ON DELETE CASCADE,
  crop_name VARCHAR(100) NOT NULL,
  season VARCHAR(40) NOT NULL CHECK (season IN ('Kharif', 'Rabi', 'Zaid', 'Perennial', 'All')),
  suitability_score INTEGER NOT NULL CHECK (suitability_score >= 0 AND suitability_score <= 100),
  suitability_level VARCHAR(20) NOT NULL CHECK (suitability_level IN ('high', 'moderate', 'low')),
  rationale TEXT NOT NULL,
  UNIQUE (report_id, crop_name)
);

-- 10. Fertilizer Guidelines (1:N nutrient & amendment plan linked to a soil report)
CREATE TABLE IF NOT EXISTS fertilizer_guidelines (
  id SERIAL PRIMARY KEY,
  report_id INTEGER NOT NULL REFERENCES soil_reports(id) ON DELETE CASCADE,
  nutrient_or_amendment VARCHAR(80) NOT NULL,
  current_level VARCHAR(20) NOT NULL CHECK (current_level IN ('low', 'optimal', 'high')),
  recommended_product VARCHAR(120) NOT NULL,
  dosage_per_acre VARCHAR(80) NOT NULL,
  application_timing TEXT NOT NULL,
  organic_alternative TEXT,
  UNIQUE (report_id, nutrient_or_amendment)
);

-- 11. Notifications (In-app alerts per user)
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  notification_type VARCHAR(40) NOT NULL DEFAULT 'info'
    CHECK (notification_type IN ('info', 'appointment', 'sample', 'report', 'verification', 'advisory')),
  reference_id INTEGER,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Audit Logs (Administrative & critical workflow history)
CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  actor_role VARCHAR(20) NOT NULL,
  action VARCHAR(100) NOT NULL,
  target_type VARCHAR(60) NOT NULL,
  target_id INTEGER,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_users_role_active ON users(role, is_active);
CREATE INDEX IF NOT EXISTS idx_farms_farmer ON farms(farmer_id);
CREATE INDEX IF NOT EXISTS idx_labs_district_status ON laboratories(district, verification_status);
CREATE INDEX IF NOT EXISTS idx_appointments_lab_date_status ON appointments(lab_id, appointment_date, status);
CREATE INDEX IF NOT EXISTS idx_appointments_farmer_created ON appointments(farmer_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_active_farm_slot
  ON appointments(farm_id, appointment_date, time_slot)
  WHERE status NOT IN ('cancelled', 'rejected');
CREATE INDEX IF NOT EXISTS idx_samples_code ON soil_samples(sample_code);
CREATE INDEX IF NOT EXISTS idx_reports_farm_published ON soil_reports(farm_id, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);

-- 13. Password Reset Tokens (Forgot-password workflow)
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(128) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_password_reset_user ON password_reset_tokens(user_id, expires_at DESC);

-- 14. Saved Crop Recommendations (Farmer-saved advisory snapshots)
CREATE TABLE IF NOT EXISTS saved_crop_recommendations (
  id SERIAL PRIMARY KEY,
  farmer_id INTEGER NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
  farm_id INTEGER REFERENCES farms(id) ON DELETE SET NULL,
  report_id INTEGER REFERENCES soil_reports(id) ON DELETE SET NULL,
  title VARCHAR(150) NOT NULL,
  inputs JSONB NOT NULL,
  recommended_crops JSONB NOT NULL,
  soil_management_suggestions JSONB NOT NULL,
  advisory_disclaimer TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_saved_recommendations_farmer ON saved_crop_recommendations(farmer_id, created_at DESC);

-- 15. Fertilizer Calculations History (Farmer-saved fertilizer calculator results)
CREATE TABLE IF NOT EXISTS fertilizer_calculations (
  id SERIAL PRIMARY KEY,
  farmer_id INTEGER NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
  farm_id INTEGER REFERENCES farms(id) ON DELETE SET NULL,
  report_id INTEGER REFERENCES soil_reports(id) ON DELETE SET NULL,
  crop_name VARCHAR(100) NOT NULL,
  area_value NUMERIC(8,2) NOT NULL CHECK (area_value > 0),
  area_unit VARCHAR(20) NOT NULL CHECK (area_unit IN ('acres', 'hectares', 'bigha')),
  area_hectares NUMERIC(10,4) NOT NULL,
  laboratory_measurements JSONB NOT NULL,
  calculated_guidance JSONB NOT NULL,
  verification_disclaimer TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fertilizer_calc_farmer ON fertilizer_calculations(farmer_id, created_at DESC);

-- 16. Notification Delivery Logs (Website, Email, SMS delivery audit & failure tracking)
CREATE TABLE IF NOT EXISTS notification_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type VARCHAR(50) NOT NULL,
  channel VARCHAR(20) NOT NULL CHECK (channel IN ('website', 'email', 'sms')),
  recipient VARCHAR(150),
  status VARCHAR(20) NOT NULL CHECK (status IN ('sent', 'unavailable', 'failed')),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notification_logs_user_created ON notification_logs(user_id, created_at DESC);

