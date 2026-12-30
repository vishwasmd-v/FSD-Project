-- =====================================================================
-- MEDIWISE AI-POWERED SMART HEALTHCARE ASSISTANCE PLATFORM
-- DATABASE SCHEMA DEFINITION (MySQL 8.0+)
-- =====================================================================

CREATE DATABASE IF NOT EXISTS mediwise_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE mediwise_db;

-- ---------------------------------------------------------------------
-- TABLE 1: USERS (Authentication & Role-Based Access)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    phone VARCHAR(20) NULL,
    phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
    sms_consent BOOLEAN NOT NULL DEFAULT FALSE,
    sms_consent_at DATETIME NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('citizen', 'doctor', 'hospital_admin') NOT NULL DEFAULT 'citizen',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_users_email (email),
    INDEX idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- TABLE 2: FAMILY_MEMBERS (User-Owned Caregiver & Senior Profiles)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS family_members (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    relationship VARCHAR(50) NOT NULL,
    date_of_birth DATE NULL,
    gender ENUM('Male', 'Female', 'Other') NOT NULL,
    blood_group VARCHAR(20) NULL,
    chronic_conditions TEXT NULL,
    allergies TEXT NULL,
    emergency_contact VARCHAR(25) NULL,
    is_elderly BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_family_user (user_id),
    INDEX idx_family_elderly (is_elderly)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- TABLE 3: HOSPITALS (Initial Directory for Bengaluru & Mysuru)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hospitals (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    city VARCHAR(50) NOT NULL,                        -- 'Bengaluru' or 'Mysuru'
    locality VARCHAR(100) NOT NULL,                    -- 'Basavanagudi', 'Bannerghatta Road', etc.
    address TEXT NULL,                                -- Known address or NULL if pending verification
    contact_number VARCHAR(50) NULL,
    emergency_number VARCHAR(50) NULL,
    website VARCHAR(255) NULL,
    google_place_id VARCHAR(150) NULL UNIQUE,         -- Google Places unique reference
    latitude DECIMAL(10, 8) NULL,
    longitude DECIMAL(11, 8) NULL,
    rating DECIMAL(2, 1) NULL,                        -- Sourced rating (e.g. 4.3), NULL if unverified
    review_count INT NOT NULL DEFAULT 0,
    rating_source VARCHAR(100) NULL,                  -- Source of rating (e.g., 'Google Places', 'Owner Reference')
    verification_status ENUM('verified', 'pending', 'unverified') NOT NULL DEFAULT 'pending',
    data_source VARCHAR(100) NOT NULL DEFAULT 'owner_reference',
    last_verified_date DATE NULL,
    cashless_insurance_available BOOLEAN NOT NULL DEFAULT FALSE,
    emergency_24x7 BOOLEAN NOT NULL DEFAULT FALSE,
    icu_beds_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_hospitals_city_locality (city, locality),
    INDEX idx_hospitals_verification (verification_status),
    INDEX idx_hospitals_rating (rating),
    UNIQUE KEY uk_hospital_identity (name, locality, city)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- TABLE 4: HOSPITAL_SERVICES (Medical Specialties & Departments)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hospital_services (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    specialty_name VARCHAR(100) NOT NULL,              -- e.g. 'Cardiology', 'Orthopedics'
    service_description TEXT NULL,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    UNIQUE KEY uk_hospital_service (hospital_id, specialty_name),
    INDEX idx_services_specialty (specialty_name),
    INDEX idx_services_hospital (hospital_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- TABLE 5: TREATMENT_ESTIMATES (Verified / Sourced Treatment Prices)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS treatment_estimates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    treatment_name VARCHAR(150) NOT NULL,
    min_cost DECIMAL(10, 2) NULL,                      -- NULL if unavailable
    max_cost DECIMAL(10, 2) NULL,                      -- NULL if unavailable
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    price_source VARCHAR(150) NOT NULL,                -- 'Official Published Tariff', 'Official Quotation', etc.
    verification_status ENUM('verified', 'pending', 'unverified') NOT NULL DEFAULT 'pending',
    last_verified_date DATE NULL,
    validity_expiry_date DATE NULL,
    notes TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    UNIQUE KEY uk_hospital_treatment (hospital_id, treatment_name),
    INDEX idx_treatment_hospital (hospital_id),
    INDEX idx_treatment_name (treatment_name),
    INDEX idx_treatment_verification (verification_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- TABLE 6: HOSPITAL_REVIEWS (Properly Sourced Patient Reviews)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hospital_reviews (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    author_name VARCHAR(120) NOT NULL,
    rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NULL,
    review_source VARCHAR(100) NOT NULL DEFAULT 'Google Places Verified',
    review_date DATE NOT NULL,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    INDEX idx_reviews_hospital (hospital_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- TABLE 7: APPOINTMENTS (User & Family Appointment Scheduling)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS appointments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    member_id INT NOT NULL,
    hospital_id INT NOT NULL,
    doctor_name VARCHAR(120) NOT NULL,
    specialty VARCHAR(100) NOT NULL,
    appointment_date DATE NOT NULL,
    time_slot VARCHAR(30) NOT NULL,
    status ENUM('Upcoming', 'Completed', 'Cancelled', 'Rescheduled') NOT NULL DEFAULT 'Upcoming',
    reason_for_visit TEXT NULL,
    notes TEXT NULL,
    reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    reminder_frequency ENUM('24 Hours Before', '2 Hours Before', 'Both') NOT NULL DEFAULT 'Both',
    sms_consent BOOLEAN NOT NULL DEFAULT FALSE,
    patient_mobile VARCHAR(20) NULL,
    caregiver_assisted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (member_id) REFERENCES family_members(id) ON DELETE CASCADE,
    FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    INDEX idx_appointments_user (user_id),
    INDEX idx_appointments_member (member_id),
    INDEX idx_appointments_date_status (appointment_date, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- TABLE 8: PRESCRIPTIONS (Patient Prescription Repository)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS prescriptions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    member_id INT NOT NULL,
    hospital_id INT NULL,
    doctor_name VARCHAR(120) NOT NULL,
    diagnosis TEXT NOT NULL,
    prescription_date DATE NOT NULL,
    follow_up_date DATE NULL,
    notes TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (member_id) REFERENCES family_members(id) ON DELETE CASCADE,
    FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE SET NULL,
    INDEX idx_prescriptions_user (user_id),
    INDEX idx_prescriptions_member (member_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- TABLE 9: PRESCRIPTION_MEDICATIONS (Individual Prescribed Medicines)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS prescription_medications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    prescription_id INT NOT NULL,
    medicine_name VARCHAR(120) NOT NULL,
    dosage VARCHAR(50) NOT NULL,                        -- e.g. '500 mg', '1 tablet'
    frequency VARCHAR(50) NOT NULL,                     -- e.g. 'Once daily', 'Twice daily'
    timing ENUM('Before Meals', 'After Meals', 'With Food', 'Bedtime') NOT NULL,
    duration VARCHAR(50) NOT NULL,                      -- e.g. '14 days', 'Ongoing'
    instructions TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (prescription_id) REFERENCES prescriptions(id) ON DELETE CASCADE,
    INDEX idx_medications_rx (prescription_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- TABLE 10: MEDICAL_REPORTS (Privately Stored Documents & OCR Metadata)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS medical_reports (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    member_id INT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(255) NOT NULL,                    -- Server-side private storage path
    file_type VARCHAR(80) NOT NULL,                     -- 'application/pdf', 'image/png', etc.
    file_size_bytes INT NOT NULL,
    report_type VARCHAR(100) NOT NULL,                  -- 'Complete Blood Count', 'Lipid Profile', etc.
    extracted_text LONGTEXT NULL,                       -- Raw text extracted via OCR
    ocr_status ENUM('pending', 'processing', 'completed', 'failed') NOT NULL DEFAULT 'pending',
    ai_status ENUM('pending', 'processing', 'completed', 'failed') NOT NULL DEFAULT 'pending',
    user_consent BOOLEAN NOT NULL DEFAULT FALSE,        -- Explicit consent for AI processing
    uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (member_id) REFERENCES family_members(id) ON DELETE CASCADE,
    INDEX idx_reports_user (user_id),
    INDEX idx_reports_member (member_id),
    INDEX idx_reports_ocr_status (ocr_status),
    INDEX idx_reports_ai_status (ai_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- TABLE 11: REPORT_ANALYSES (Extracted Biomarkers & Genuine Gemini Output)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS report_analyses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    report_id INT NOT NULL UNIQUE,
    overall_health_summary TEXT NULL,
    risk_assessment ENUM('Low Risk', 'Moderate Risk', 'High Risk Attention Needed') NULL,
    extracted_biomarkers JSON NULL,                     -- Structured JSON array of detected laboratory parameters
    nutritional_deficiencies JSON NULL,                 -- Sourced nutritional insights and dietary sources
    recommended_specialist VARCHAR(120) NULL,           -- Suggested specialist to consult (e.g. Diabetologist)
    suggested_doctor_questions JSON NULL,               -- Array of suggested questions for the doctor
    actionable_next_steps JSON NULL,                    -- Array of recommended non-clinical lifestyle steps
    educational_disclaimer TEXT NOT NULL,
    gemini_model_used VARCHAR(255) NULL,
    analyzed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (report_id) REFERENCES medical_reports(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- TABLE 12: NOTIFICATIONS (Appointment Reminders & System Alerts)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    appointment_id INT NULL,
    notification_type ENUM('24_hour_reminder', '2_hour_reminder', 'system_alert') NOT NULL,
    channel ENUM('sms', 'in_app') NOT NULL DEFAULT 'sms',
    recipient_phone VARCHAR(20) NULL,
    scheduled_time DATETIME NOT NULL,
    status ENUM('pending', 'processing', 'sent', 'failed', 'cancelled') NOT NULL DEFAULT 'pending',
    message TEXT NOT NULL,
    provider VARCHAR(50) NULL DEFAULT 'MSG91',
    provider_message_id VARCHAR(150) NULL,
    dlt_template_id VARCHAR(64) NULL,
    attempts INT NOT NULL DEFAULT 0,
    last_error TEXT NULL,
    sent_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
    UNIQUE KEY uk_unique_reminder (appointment_id, notification_type),
    INDEX idx_notifications_user_status (user_id, status),
    INDEX idx_notifications_scheduled (scheduled_time, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- TABLE 13: EMAIL_VERIFICATIONS (Pending Registrations & Hashed OTPs)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS email_verifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    phone VARCHAR(20) NULL,
    password_hash VARCHAR(255) NOT NULL,
    otp_hash VARCHAR(128) NOT NULL,
    expires_at DATETIME NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    resend_count INT NOT NULL DEFAULT 0,
    last_sent_at DATETIME NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email_verifications_email (email),
    INDEX idx_email_verifications_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
