-- Smart Soil – Idempotent Sample Seed Data
-- Default test password for all seeded users: Password@123

-- 1. Users
INSERT INTO users (full_name, email, phone, password_hash, role, is_active)
VALUES
  ('Dr. Asha Verma', 'admin@smartsoil.org', '9000000001', '$2b$10$tRZyNPF4k058X3UcYu7iyOhRyt5OeBNqj0IP3scM03FP6nvYdWLy6', 'admin', TRUE),
  ('Ramesh Patel', 'ramesh.farmer@smartsoil.org', '9000000002', '$2b$10$tRZyNPF4k058X3UcYu7iyOhRyt5OeBNqj0IP3scM03FP6nvYdWLy6', 'farmer', TRUE),
  ('Sunita Devi', 'sunita.farmer@smartsoil.org', '9000000003', '$2b$10$tRZyNPF4k058X3UcYu7iyOhRyt5OeBNqj0IP3scM03FP6nvYdWLy6', 'farmer', TRUE),
  ('GreenLeaf Soil Lab', 'contact@greenleaflab.org', '9000000004', '$2b$10$tRZyNPF4k058X3UcYu7iyOhRyt5OeBNqj0IP3scM03FP6nvYdWLy6', 'lab', TRUE),
  ('AgriCare Diagnostics', 'info@agricarelab.org', '9000000005', '$2b$10$tRZyNPF4k058X3UcYu7iyOhRyt5OeBNqj0IP3scM03FP6nvYdWLy6', 'lab', TRUE)
ON CONFLICT (email) DO NOTHING;

-- 2. Farmers
INSERT INTO farmers (user_id, village, district, state, pincode, preferred_language)
SELECT id, 'Kheda', 'Anand', 'Gujarat', '388001', 'en'
FROM users WHERE email = 'ramesh.farmer@smartsoil.org'
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO farmers (user_id, village, district, state, pincode, preferred_language)
SELECT id, 'Rampur', 'Karnal', 'Haryana', '132001', 'en'
FROM users WHERE email = 'sunita.farmer@smartsoil.org'
ON CONFLICT (user_id) DO NOTHING;

-- 3. Farms
INSERT INTO farms (farmer_id, farm_name, area_acres, village, district, state, soil_type, irrigation_type, previous_crop)
SELECT f.id, 'East Canal Plot', 4.50, 'Kheda', 'Anand', 'Gujarat', 'Alluvial', 'Canal', 'Wheat'
FROM farmers f JOIN users u ON f.user_id = u.id
WHERE u.email = 'ramesh.farmer@smartsoil.org'
ON CONFLICT (farmer_id, farm_name) DO NOTHING;

INSERT INTO farms (farmer_id, farm_name, area_acres, village, district, state, soil_type, irrigation_type, previous_crop)
SELECT f.id, 'North Borewell Plot', 3.00, 'Rampur', 'Karnal', 'Haryana', 'Loamy', 'Borewell', 'Rice'
FROM farmers f JOIN users u ON f.user_id = u.id
WHERE u.email = 'sunita.farmer@smartsoil.org'
ON CONFLICT (farmer_id, farm_name) DO NOTHING;

-- 4. Laboratories (1 approved, 1 pending verification)
INSERT INTO laboratories (user_id, lab_name, license_number, address, district, state, contact_phone, daily_capacity, base_fee, verification_status, verified_by, verified_at)
SELECT
  lab_user.id,
  'GreenLeaf Soil Testing Center',
  'LIC-GJ-2026-101',
  'Plot 14, Krishi Mandi Road, Anand',
  'Anand',
  'Gujarat',
  '9000000004',
  20,
  250.00,
  'approved',
  admin_user.id,
  NOW()
FROM users lab_user, users admin_user
WHERE lab_user.email = 'contact@greenleaflab.org'
  AND admin_user.email = 'admin@smartsoil.org'
ON CONFLICT (license_number) DO NOTHING;

UPDATE laboratories
SET latitude = 22.564500,
    longitude = 72.928900
WHERE license_number = 'LIC-GJ-2026-101'
  AND latitude IS NULL;

INSERT INTO laboratories (user_id, lab_name, license_number, address, district, state, contact_phone, daily_capacity, base_fee, verification_status)
SELECT
  id,
  'AgriCare Diagnostics Karnal',
  'LIC-HR-2026-205',
  'Sector 12, Grain Market, Karnal',
  'Karnal',
  'Haryana',
  '9000000005',
  15,
  300.00,
  'pending'
FROM users
WHERE email = 'info@agricarelab.org'
ON CONFLICT (license_number) DO NOTHING;

-- 5. Appointments
INSERT INTO appointments (booking_code, farmer_id, farm_id, lab_id, test_package, appointment_date, time_slot, collection_type, status, total_fee)
SELECT
  'SS-2026-0001',
  f.id,
  fm.id,
  l.id,
  'Complete Soil Health',
  CURRENT_DATE - INTERVAL '5 days',
  '09:00 AM - 11:00 AM',
  'drop_off',
  'completed',
  250.00
FROM farmers f
JOIN users u ON f.user_id = u.id
JOIN farms fm ON fm.farmer_id = f.id AND fm.farm_name = 'East Canal Plot'
JOIN laboratories l ON l.license_number = 'LIC-GJ-2026-101'
WHERE u.email = 'ramesh.farmer@smartsoil.org'
ON CONFLICT (booking_code) DO NOTHING;

INSERT INTO appointments (booking_code, farmer_id, farm_id, lab_id, test_package, appointment_date, time_slot, collection_type, pickup_address, status, total_fee)
SELECT
  'SS-2026-0002',
  f.id,
  fm.id,
  l.id,
  'Basic NPK + pH',
  CURRENT_DATE + INTERVAL '2 days',
  '11:00 AM - 01:00 PM',
  'field_pickup',
  'Rampur Village, Near Water Tank, Karnal',
  'confirmed',
  250.00
FROM farmers f
JOIN users u ON f.user_id = u.id
JOIN farms fm ON fm.farmer_id = f.id AND fm.farm_name = 'North Borewell Plot'
JOIN laboratories l ON l.license_number = 'LIC-GJ-2026-101'
WHERE u.email = 'sunita.farmer@smartsoil.org'
ON CONFLICT (booking_code) DO NOTHING;

-- 6. Soil Samples
INSERT INTO soil_samples (appointment_id, sample_code, collector_name, collected_at, received_at, sample_condition, notes)
SELECT
  id,
  'SMP-2026-0001',
  'Ramesh Patel (Self Drop-off)',
  NOW() - INTERVAL '5 days',
  NOW() - INTERVAL '5 days',
  'acceptable',
  '500g composite topsoil sample, clean and dry.'
FROM appointments
WHERE booking_code = 'SS-2026-0001'
ON CONFLICT (sample_code) DO NOTHING;

-- 7. Soil Results
INSERT INTO soil_results (sample_id, tested_by, ph, ec, organic_carbon, nitrogen, phosphorus, potassium, sulphur, zinc, iron, boron)
SELECT
  id,
  'Kiran Shah (Senior Lab Analyst)',
  6.85,
  0.42,
  0.68,
  210.00,
  22.50,
  185.00,
  14.20,
  0.85,
  5.10,
  0.65
FROM soil_samples
WHERE sample_code = 'SMP-2026-0001'
ON CONFLICT (sample_id) DO NOTHING;

-- 8. Soil Reports
INSERT INTO soil_reports (report_code, appointment_id, result_id, farm_id, lab_id, health_score, overall_status, lab_remarks)
SELECT
  'RPT-2026-0001',
  a.id,
  sr.id,
  a.farm_id,
  a.lab_id,
  78,
  'good',
  'Soil pH and organic carbon are in healthy range. Nitrogen is slightly low; supplement before sowing.'
FROM appointments a
JOIN soil_samples ss ON ss.appointment_id = a.id
JOIN soil_results sr ON sr.sample_id = ss.id
WHERE a.booking_code = 'SS-2026-0001'
ON CONFLICT (report_code) DO NOTHING;

UPDATE soil_results
SET result_status = 'published',
    verified_by = 'Dr. Meera Desai (Lab Director)',
    verified_at = NOW() - INTERVAL '4 days'
WHERE id IN (SELECT result_id FROM soil_reports)
  AND result_status = 'draft';

-- 9. Crop Recommendations
INSERT INTO crop_recommendations (report_id, crop_name, season, suitability_score, suitability_level, rationale)
SELECT id, 'Wheat', 'Rabi', 90, 'high', 'Neutral pH (6.85) and alluvial loamy texture are ideal for Wheat.'
FROM soil_reports WHERE report_code = 'RPT-2026-0001'
ON CONFLICT (report_id, crop_name) DO NOTHING;

INSERT INTO crop_recommendations (report_id, crop_name, season, suitability_score, suitability_level, rationale)
SELECT id, 'Maize', 'Kharif', 84, 'high', 'Good potassium and micronutrient levels support Maize growth with basal nitrogen.'
FROM soil_reports WHERE report_code = 'RPT-2026-0001'
ON CONFLICT (report_id, crop_name) DO NOTHING;

-- 10. Fertilizer Guidelines
INSERT INTO fertilizer_guidelines (report_id, nutrient_or_amendment, current_level, recommended_product, dosage_per_acre, application_timing, organic_alternative)
SELECT
  id,
  'Nitrogen (N)',
  'low',
  'Urea (46% N)',
  '45 kg/acre',
  'Apply 50% at sowing and 50% at 30 days after sowing.',
  '2 tonnes/acre well-decomposed Farmyard Manure (FYM) or Vermicompost'
FROM soil_reports WHERE report_code = 'RPT-2026-0001'
ON CONFLICT (report_id, nutrient_or_amendment) DO NOTHING;

INSERT INTO fertilizer_guidelines (report_id, nutrient_or_amendment, current_level, recommended_product, dosage_per_acre, application_timing, organic_alternative)
SELECT
  id,
  'Phosphorus (P)',
  'optimal',
  'DAP (18-46-0)',
  '20 kg/acre (maintenance)',
  'Apply as basal dose at sowing.',
  'Rock Phosphate + PSB biofertilizer'
FROM soil_reports WHERE report_code = 'RPT-2026-0001'
ON CONFLICT (report_id, nutrient_or_amendment) DO NOTHING;

-- 11. Notifications
INSERT INTO notifications (user_id, title, message, notification_type, reference_id)
SELECT
  u.id,
  'Soil Health Report Ready',
  'Your soil report RPT-2026-0001 for East Canal Plot is now ready to view and download.',
  'report',
  r.id
FROM users u, soil_reports r
WHERE u.email = 'ramesh.farmer@smartsoil.org'
  AND r.report_code = 'RPT-2026-0001'
  AND NOT EXISTS (
    SELECT 1 FROM notifications n WHERE n.user_id = u.id AND n.title = 'Soil Health Report Ready'
  );

-- 12. Audit Logs
INSERT INTO audit_logs (actor_id, actor_role, action, target_type, target_id, details)
SELECT
  u.id,
  'admin',
  'LAB_APPROVED',
  'laboratories',
  l.id,
  jsonb_build_object('license_number', l.license_number, 'lab_name', l.lab_name)
FROM users u, laboratories l
WHERE u.email = 'admin@smartsoil.org'
  AND l.license_number = 'LIC-GJ-2026-101'
  AND NOT EXISTS (
    SELECT 1 FROM audit_logs a WHERE a.action = 'LAB_APPROVED' AND a.target_id = l.id
  );

