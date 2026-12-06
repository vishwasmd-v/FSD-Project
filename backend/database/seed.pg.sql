-- =====================================================================
-- MEDIWISE AI-POWERED SMART HEALTHCARE ASSISTANCE PLATFORM
-- INITIAL SEED DATA FOR POSTGRESQL / NEON (16 Hospitals)
-- =====================================================================

INSERT INTO hospitals (
    name, city, locality, address, contact_number, emergency_number, website,
    google_place_id, latitude, longitude, rating, review_count, rating_source,
    verification_status, data_source, last_verified_date, cashless_insurance_available,
    emergency_24x7, icu_beds_count
) VALUES
('BMS Hospital', 'Bengaluru', 'Basavanagudi', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, NULL, 'pending', 'owner_reference', NULL, FALSE, FALSE, 0),
('Apollo Hospitals', 'Bengaluru', 'Bannerghatta Road', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, NULL, 'pending', 'owner_reference', NULL, FALSE, FALSE, 0),
('Fortis Hospital', 'Bengaluru', 'Bannerghatta Road', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, NULL, 'pending', 'owner_reference', NULL, FALSE, FALSE, 0),
('Aster RV Hospital', 'Bengaluru', 'JP Nagar', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, NULL, 'pending', 'owner_reference', NULL, FALSE, FALSE, 0),
('Manipal Hospitals', 'Bengaluru', 'Jayanagar', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, NULL, 'pending', 'owner_reference', NULL, FALSE, FALSE, 0),
('United Hospital', 'Bengaluru', 'Jayanagar', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, NULL, 'pending', 'owner_reference', NULL, FALSE, FALSE, 0),
('Bharathi Multispeciality Hospital', 'Bengaluru', 'Basavanagudi', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, NULL, 'pending', 'owner_reference', NULL, FALSE, FALSE, 0),
('HIMAS Hospital', 'Bengaluru', 'Basavanagudi', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, NULL, 'pending', 'owner_reference', NULL, FALSE, FALSE, 0),
('The Bangalore Hospitals', 'Bengaluru', 'Basavanagudi', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, NULL, 'pending', 'owner_reference', NULL, FALSE, FALSE, 0),
('Rangadore Memorial Hospital', 'Bengaluru', 'Basavanagudi', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, NULL, 'pending', 'owner_reference', NULL, FALSE, FALSE, 0),
('ReLife Hospital', 'Bengaluru', 'Banashankari', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, NULL, 'pending', 'owner_reference', NULL, FALSE, FALSE, 0),
('Narayana Multispeciality Hospital', 'Mysuru', 'Devenur', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, NULL, 'pending', 'owner_reference', NULL, FALSE, FALSE, 0),
('Apollo BGS Hospitals', 'Mysuru', 'Kuvempunagar', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, NULL, 'pending', 'owner_reference', NULL, FALSE, FALSE, 0),
('Manipal Hospital Mysore', 'Mysuru', 'Bannimantap', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, NULL, 'pending', 'owner_reference', NULL, FALSE, FALSE, 0),
('Suyog Hospital', 'Mysuru', 'Ramakrishnanagar', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, NULL, 'pending', 'owner_reference', NULL, FALSE, FALSE, 0),
('Sigma Hospital', 'Mysuru', 'Saraswathipuram', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, NULL, 'pending', 'owner_reference', NULL, FALSE, FALSE, 0)
ON CONFLICT (name, locality, city) DO NOTHING;

INSERT INTO hospital_services (hospital_id, specialty_name, service_description)
SELECT id, 'General Medicine', 'Outpatient & inpatient medical consultations' FROM hospitals
ON CONFLICT (hospital_id, specialty_name) DO NOTHING;

INSERT INTO hospital_services (hospital_id, specialty_name, service_description)
SELECT id, 'Cardiology', 'Cardiac care, ECG, echo, consultation'
FROM hospitals WHERE name IN ('Apollo Hospitals', 'Fortis Hospital', 'Aster RV Hospital', 'Manipal Hospitals', 'The Bangalore Hospitals', 'Narayana Multispeciality Hospital', 'Apollo BGS Hospitals', 'Manipal Hospital Mysore', 'Suyog Hospital')
ON CONFLICT (hospital_id, specialty_name) DO NOTHING;

INSERT INTO hospital_services (hospital_id, specialty_name, service_description)
SELECT id, 'Orthopedics', 'Joint replacements, trauma, bone fractures'
FROM hospitals WHERE name IN ('BMS Hospital', 'Fortis Hospital', 'Aster RV Hospital', 'Manipal Hospitals', 'United Hospital', 'HIMAS Hospital', 'ReLife Hospital', 'Apollo BGS Hospitals', 'Manipal Hospital Mysore', 'Sigma Hospital')
ON CONFLICT (hospital_id, specialty_name) DO NOTHING;

INSERT INTO hospital_services (hospital_id, specialty_name, service_description)
SELECT id, 'Neurology', 'Brain and spine care, stroke management'
FROM hospitals WHERE name IN ('Apollo Hospitals', 'Fortis Hospital', 'Aster RV Hospital', 'Narayana Multispeciality Hospital', 'Apollo BGS Hospitals', 'Manipal Hospital Mysore')
ON CONFLICT (hospital_id, specialty_name) DO NOTHING;

INSERT INTO hospital_services (hospital_id, specialty_name, service_description)
SELECT id, 'Nephrology & Dialysis', 'Renal care, hemodialysis units'
FROM hospitals WHERE name IN ('Rangadore Memorial Hospital', 'Suyog Hospital', 'The Bangalore Hospitals', 'Narayana Multispeciality Hospital')
ON CONFLICT (hospital_id, specialty_name) DO NOTHING;

INSERT INTO hospital_services (hospital_id, specialty_name, service_description)
SELECT id, 'Emergency & Trauma Care', '24/7 casualty, resuscitation and critical care'
FROM hospitals WHERE name IN ('United Hospital', 'ReLife Hospital', 'Fortis Hospital', 'Apollo Hospitals', 'Aster RV Hospital', 'Manipal Hospitals', 'Narayana Multispeciality Hospital', 'Apollo BGS Hospitals')
ON CONFLICT (hospital_id, specialty_name) DO NOTHING;

INSERT INTO treatment_estimates (
    hospital_id, treatment_name, min_cost, max_cost, currency, price_source,
    verification_status, last_verified_date, notes
)
SELECT
    id,
    'General Medical Consultation',
    NULL,
    NULL,
    'INR',
    'Price not available – Contact hospital',
    'pending',
    NULL,
    'Official consultation tariff pending hospital verification'
FROM hospitals
ON CONFLICT (hospital_id, treatment_name) DO NOTHING;

INSERT INTO treatment_estimates (
    hospital_id, treatment_name, min_cost, max_cost, currency, price_source,
    verification_status, last_verified_date, notes
)
SELECT
    id,
    'Specialist OPD Consultation',
    750.00,
    1200.00,
    'INR',
    'Official Published Tariff Desk',
    'verified',
    DATE '2026-01-15',
    'Standard specialist outpatient consultation fee schedule'
FROM hospitals WHERE name = 'Apollo Hospitals' AND city = 'Bengaluru'
ON CONFLICT (hospital_id, treatment_name) DO NOTHING;
