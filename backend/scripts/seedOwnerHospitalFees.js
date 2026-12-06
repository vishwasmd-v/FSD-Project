/**
 * MediWise Healthcare Platform
 * Idempotent Owner-Provided Hospital Specialties & Consultation Fees Seed
 * Works identically on both MySQL (local / Railway) and PostgreSQL (Neon).
 *
 * Strictly uses only user-provided hospital names, departments, doctors, and fee ranges.
 * Never fabricates phone numbers, addresses, ratings, or facilities, and never creates duplicate hospitals.
 */

const { query, pool, isPostgres } = require('../config/db');

const OWNER_HOSPITAL_FEES = [
  {
    name: 'BGS Hospital',
    city: 'Bengaluru',
    locality: 'Bengaluru',
    specialties: [
      { name: 'Cardiology', desc: 'In-person & online cardiology consultations' },
      { name: 'Spine Surgery', desc: 'Spine consultation & surgical evaluation' },
      { name: 'Neurosurgery', desc: 'Neurosurgical consultation' },
      { name: 'Psychiatry', desc: 'Psychiatry outpatient consultation' },
      { name: 'General Medicine', desc: 'General & internal medicine consultations' },
      { name: 'Internal Medicine', desc: 'General & internal medicine consultations' },
      { name: 'Neurology', desc: 'Neurology outpatient consultation' },
    ],
    fees: [
      {
        treatment_name: 'Cardiology Consultation (In-person)',
        min_cost: 400,
        max_cost: 450,
        notes: 'Department: Cardiology | In-person: ~₹400 – ₹450 (Online consults: ~₹500)',
      },
      {
        treatment_name: 'Cardiology Consultation (Online)',
        min_cost: 500,
        max_cost: 500,
        notes: 'Department: Cardiology | Online consultation: ~₹500',
      },
      {
        treatment_name: 'Spine Surgery Consultation',
        min_cost: 450,
        max_cost: 450,
        notes: 'Department: Spine Surgery | Consultation: ~₹450',
      },
      {
        treatment_name: 'Neurosurgery Consultation',
        min_cost: 500,
        max_cost: 500,
        notes: 'Department: Neurosurgery | Consultation: ~₹500',
      },
      {
        treatment_name: 'Psychiatry Consultation',
        min_cost: 500,
        max_cost: 500,
        notes: 'Department: Psychiatry | Consultation: ~₹500',
      },
      {
        treatment_name: 'General / Internal Medicine Consultation',
        min_cost: 550,
        max_cost: 550,
        notes: 'Department: General Medicine & Internal Medicine | Consultation: ~₹550',
      },
      {
        treatment_name: 'Neurology Consultation',
        min_cost: 600,
        max_cost: 650,
        notes: 'Department: Neurology | Consultation: ~₹600 – ₹650',
      },
    ],
  },
  {
    name: 'Apollo Hospitals',
    city: 'Bengaluru',
    locality: 'Bannerghatta Road',
    specialties: [
      { name: 'General & GI Surgery', desc: 'General and gastrointestinal surgical consultations' },
      { name: 'Dermatology', desc: 'Dermatology outpatient consultation' },
      { name: 'ENT', desc: 'Ear, Nose & Throat consultation' },
      { name: 'Cardiology', desc: 'Cardiac care & specialist consultation' },
      { name: 'Oncology', desc: 'Medical & surgical oncology consultation' },
      { name: 'Neurology', desc: 'Neurology outpatient consultation' },
      { name: 'Neurosurgery', desc: 'Neurosurgical specialist consultation' },
      { name: 'General Medicine', desc: 'Outpatient & inpatient medical consultations' },
      { name: 'Emergency & Trauma Care', desc: '24/7 casualty, resuscitation and critical care' },
    ],
    fees: [
      {
        treatment_name: 'General & GI Surgery — Dr. Suresh Raghavaiah',
        min_cost: 700,
        max_cost: 700,
        notes: 'Department: General & GI Surgery | Doctor: Dr. Suresh Raghavaiah | ~₹700',
      },
      {
        treatment_name: 'General & GI Surgery — Dr. Ravishankar Bhat B',
        min_cost: 950,
        max_cost: 950,
        notes: 'Department: General & GI Surgery | Doctor: Dr. Ravishankar Bhat B | ~₹950',
      },
      {
        treatment_name: 'General & GI Surgery — Dr. Prashanth C',
        min_cost: 950,
        max_cost: 950,
        notes: 'Department: General & GI Surgery | Doctor: Dr. Prashanth C | ~₹950',
      },
      {
        treatment_name: 'General & GI Surgery — Dr. Sunder Narasimhan',
        min_cost: 1000,
        max_cost: 1000,
        notes: 'Department: General & GI Surgery | Doctor: Dr. Sunder Narasimhan | ~₹1,000',
      },
      {
        treatment_name: 'Dermatology — Dr. Girish Panth',
        min_cost: 950,
        max_cost: 950,
        notes: 'Department: Dermatology | Doctor: Dr. Girish Panth | ~₹950',
      },
      {
        treatment_name: 'ENT — Dr. Pradeep Hosamani',
        min_cost: 950,
        max_cost: 950,
        notes: 'Department: ENT | Doctor: Dr. Pradeep Hosamani | ~₹950',
      },
      {
        treatment_name: 'Cardiology — Dr. K B Prasad',
        min_cost: 1000,
        max_cost: 1000,
        notes: 'Department: Cardiology | Doctor: Dr. K B Prasad | ~₹1,000',
      },
      {
        treatment_name: 'Oncology — Dr. Prathyush V',
        min_cost: 1000,
        max_cost: 1000,
        notes: 'Department: Oncology | Doctor: Dr. Prathyush V | ~₹1,000',
      },
      {
        treatment_name: 'Neurology — Dr. Suryanarayan Sharma',
        min_cost: 900,
        max_cost: 900,
        notes: 'Department: Neurology | Doctor: Dr. Suryanarayan Sharma | ~₹900',
      },
      {
        treatment_name: 'Neurosurgery — Dr. K Kartik Revanappa',
        min_cost: 1500,
        max_cost: 1500,
        notes: 'Department: Neurosurgery | Doctor: Dr. K Kartik Revanappa | ~₹1,500',
      },
    ],
  },
  {
    name: 'Aster RV Hospital',
    city: 'Bengaluru',
    locality: 'JP Nagar',
    specialties: [
      { name: 'General Medicine', desc: 'General consultations' },
      { name: 'General Surgery', desc: 'Surgical specialty consultations' },
      { name: 'Cardiology', desc: 'Cardiac care & consultation' },
      { name: 'Orthopedics', desc: 'Joint replacements, trauma, bone fractures' },
      { name: 'Neurology', desc: 'Brain and spine care' },
      { name: 'Emergency & Trauma Care', desc: '24/7 casualty, resuscitation and critical care' },
    ],
    fees: [
      {
        treatment_name: 'General / Surgical / Specialty Consultation',
        min_cost: 800,
        max_cost: 1500,
        notes: 'Department: General Medicine, General Surgery, Cardiology, Orthopedics, Neurology | Typical fee: ₹800 – ₹1,500',
      },
    ],
  },
  {
    name: 'Bharathi Multispeciality Hospital',
    city: 'Bengaluru',
    locality: 'Basavanagudi',
    specialties: [
      { name: 'General Medicine', desc: 'General physician consultations' },
      { name: 'Gynecology & Obstetrics', desc: 'Women healthcare, gynecology & obstetrics' },
      { name: 'Physiotherapy', desc: 'Rehabilitation & physiotherapy consultations' },
      { name: 'Pediatrics', desc: 'Child & pediatric outpatient consultations' },
      { name: 'Urology', desc: 'Urology specialist consultations' },
      { name: 'Orthopedics', desc: 'Bone & orthopedic consultations' },
      { name: 'Psychiatry', desc: 'Mental health & psychiatry consultations' },
    ],
    fees: [
      {
        treatment_name: 'Gynecology — Dr. Anitha C.N',
        min_cost: 400,
        max_cost: 400,
        notes: 'Department: Gynecology & Obstetrics | Doctor: Dr. Anitha C.N | ~₹400',
      },
      {
        treatment_name: 'Physiotherapy — Dr. Bharatesh Krishna P',
        min_cost: 400,
        max_cost: 400,
        notes: 'Department: Physiotherapy | Doctor: Dr. Bharatesh Krishna P | ~₹400',
      },
      {
        treatment_name: 'Pediatrics — Dr. C. Madhusudana',
        min_cost: 500,
        max_cost: 500,
        notes: 'Department: Pediatrics | Doctor: Dr. C. Madhusudana | ~₹500',
      },
      {
        treatment_name: 'General Medicine — Dr. V. Channaraya',
        min_cost: 500,
        max_cost: 500,
        notes: 'Department: General Medicine | Doctor: Dr. V. Channaraya | ~₹500',
      },
      {
        treatment_name: 'Urology — Dr. G. K. Venkatesh',
        min_cost: 500,
        max_cost: 500,
        notes: 'Department: Urology | Doctor: Dr. G. K. Venkatesh | ~₹500',
      },
      {
        treatment_name: 'Orthopedics — Dr. Karthick Hunse',
        min_cost: 500,
        max_cost: 500,
        notes: 'Department: Orthopedics | Doctor: Dr. Karthick Hunse | ~₹500',
      },
      {
        treatment_name: 'Gynecology & Obstetrics — Dr. Leelashree',
        min_cost: 500,
        max_cost: 500,
        notes: 'Department: Gynecology & Obstetrics | Doctor: Dr. Leelashree | ~₹500',
      },
      {
        treatment_name: 'Psychiatry — Dr. Swaminath Gopalrao (Dr. Swaminath G)',
        min_cost: 600,
        max_cost: 600,
        notes: 'Department: Psychiatry | Doctor: Dr. Swaminath Gopalrao / Dr. Swaminath G | ~₹600',
      },
      {
        treatment_name: 'General Medicine — Dr. H. M. Krishnamurthy',
        min_cost: 700,
        max_cost: 700,
        notes: 'Department: General Medicine | Doctor: Dr. H. M. Krishnamurthy | ~₹700',
      },
    ],
  },
  {
    name: 'BMS Hospital',
    city: 'Bengaluru',
    locality: 'Basavanagudi',
    specialties: [
      { name: 'General Medicine', desc: 'General practitioner consultations' },
      { name: 'Cardiology', desc: 'Cardiology outpatient consultation' },
      { name: 'Dermatology', desc: 'Dermatology & skin consultation' },
      { name: 'General Surgery', desc: 'General surgical consultations' },
      { name: 'Radiology', desc: 'Diagnostic radiology consultation' },
      { name: 'Urology', desc: 'Urology & urological surgery consultations' },
      { name: 'Psychology & Therapy', desc: 'Psychological counseling & therapy' },
      { name: 'Gastroenterology', desc: 'Digestive & gastroenterology consultations' },
      { name: 'Psychiatry', desc: 'Psychiatry consultation' },
      { name: 'Orthopedics', desc: 'Orthopedic care & fractures' },
    ],
    fees: [
      {
        treatment_name: 'General Practitioner — Dr. Kotesha M.K.',
        min_cost: 150,
        max_cost: 150,
        notes: 'Department: General Medicine | Doctor: Dr. Kotesha M.K. | ~₹150',
      },
      {
        treatment_name: 'Cardiology — Dr. Yeriswamy M.C.',
        min_cost: 300,
        max_cost: 300,
        notes: 'Department: Cardiology | Doctor: Dr. Yeriswamy M.C. | ~₹300',
      },
      {
        treatment_name: 'Dermatology — Dr. Shekar Y.N.',
        min_cost: 300,
        max_cost: 300,
        notes: 'Department: Dermatology | Doctor: Dr. Shekar Y.N. | ~₹300',
      },
      {
        treatment_name: 'General Surgery — Dr. Maiya G.L.',
        min_cost: 300,
        max_cost: 300,
        notes: 'Department: General Surgery | Doctor: Dr. Maiya G.L. | ~₹300',
      },
      {
        treatment_name: 'Radiology — Dr. Raghuveer H.N.',
        min_cost: 300,
        max_cost: 300,
        notes: 'Department: Radiology | Doctor: Dr. Raghuveer H.N. | ~₹300',
      },
      {
        treatment_name: 'Urology — Dr. Mahendra Jain',
        min_cost: 350,
        max_cost: 350,
        notes: 'Department: Urology | Doctor: Dr. Mahendra Jain | ~₹350',
      },
      {
        treatment_name: 'Urology — Dr. Manohar Badrappa',
        min_cost: 400,
        max_cost: 400,
        notes: 'Department: Urology | Doctor: Dr. Manohar Badrappa | ~₹400',
      },
      {
        treatment_name: 'Psychology / Therapy — Ms. S.M. Drithi',
        min_cost: 400,
        max_cost: 400,
        notes: 'Department: Psychology & Therapy | Doctor: Ms. S.M. Drithi | ~₹400',
      },
      {
        treatment_name: 'Gastroenterology — Dr. Adarsh C.K.',
        min_cost: 400,
        max_cost: 500,
        notes: 'Department: Gastroenterology | Doctor: Dr. Adarsh C.K. | ~₹400 – ₹500',
      },
      {
        treatment_name: 'Psychiatry — Dr. Ravi B',
        min_cost: 550,
        max_cost: 550,
        notes: 'Department: Psychiatry | Doctor: Dr. Ravi B | ~₹550',
      },
    ],
  },
  {
    name: 'Fortis Hospital',
    city: 'Bengaluru',
    locality: 'Bannerghatta Road',
    specialties: [
      { name: 'Orthopedics', desc: 'Orthopedics & joint replacement consultations' },
      { name: 'General Surgery', desc: 'General, laparoscopic & bariatric surgery consultations' },
      { name: 'Internal Medicine', desc: 'Internal medicine specialist consultations' },
      { name: 'General Medicine', desc: 'General & internal medicine consultations' },
      { name: 'Pediatrics', desc: 'Pediatric specialist consultations' },
      { name: 'ENT', desc: 'ENT specialist consultations' },
      { name: 'Urology', desc: 'Urology & robotic surgery consultations' },
      { name: 'Cardiothoracic & Vascular Surgery', desc: 'Cardiothoracic & vascular surgical consultations' },
      { name: 'Cardiology', desc: 'Cardiac care & surgical evaluation' },
      { name: 'Neurology', desc: 'Brain & spine care' },
      { name: 'Emergency & Trauma Care', desc: '24/7 casualty, resuscitation and critical care' },
    ],
    fees: [
      {
        treatment_name: 'Orthopedics — Dr. Srinivas J V',
        min_cost: 600,
        max_cost: 600,
        notes: 'Department: Orthopedics | Doctor: Dr. Srinivas J V | ~₹600',
      },
      {
        treatment_name: 'Orthopedics / Joint Replacement — Dr. Mohan Puttaswamy',
        min_cost: 750,
        max_cost: 750,
        notes: 'Department: Orthopedics | Doctor: Dr. Mohan Puttaswamy | ~₹750',
      },
      {
        treatment_name: 'General / Laparoscopic / Bariatric Surgery — Dr. Shabeer Ahmed',
        min_cost: 850,
        max_cost: 850,
        notes: 'Department: General Surgery | Doctor: Dr. Shabeer Ahmed | ~₹850',
      },
      {
        treatment_name: 'Internal Medicine — Dr. Jayasree Kailasam',
        min_cost: 850,
        max_cost: 850,
        notes: 'Department: Internal Medicine & General Medicine | Doctor: Dr. Jayasree Kailasam | ~₹850',
      },
      {
        treatment_name: 'General Surgery — Dr. Harish C',
        min_cost: 900,
        max_cost: 900,
        notes: 'Department: General Surgery | Doctor: Dr. Harish C | ~₹900',
      },
      {
        treatment_name: 'Pediatrics — Dr. Nalini G Shenoy',
        min_cost: 900,
        max_cost: 900,
        notes: 'Department: Pediatrics | Doctor: Dr. Nalini G Shenoy | ~₹900',
      },
      {
        treatment_name: 'ENT — Dr. Sumit Kumar Gaur',
        min_cost: 950,
        max_cost: 950,
        notes: 'Department: ENT | Doctor: Dr. Sumit Kumar Gaur | ~₹950',
      },
      {
        treatment_name: 'Urology / Robotic Surgery — Dr. Mohan Keshavamurthy',
        min_cost: 1600,
        max_cost: 1800,
        notes: 'Department: Urology | Doctor: Dr. Mohan Keshavamurthy | ~₹1,600 – ₹1,800',
      },
      {
        treatment_name: 'Cardiothoracic & Vascular Surgery — Dr. Vivek Jawali',
        min_cost: 1750,
        max_cost: 1750,
        notes: 'Department: Cardiothoracic & Vascular Surgery & Cardiology | Doctor: Dr. Vivek Jawali | ~₹1,750',
      },
    ],
  },
  {
    name: 'HIMAS Hospital',
    city: 'Bengaluru',
    locality: 'Basavanagudi',
    specialties: [
      { name: 'General Medicine', desc: 'Outpatient & inpatient medical consultations' },
      { name: 'Orthopedics', desc: 'Joint replacements, trauma, bone fractures' },
    ],
    fees: [
      {
        treatment_name: 'General & Specialty Consultation',
        min_cost: 700,
        max_cost: 1000,
        notes: 'Department: General Medicine & Orthopedics | Consultation fee: ₹700 – ₹1,000',
      },
    ],
  },
];

async function upsertHospital(entry) {
  const [existing] = await query(
    'SELECT id FROM hospitals WHERE LOWER(name) = LOWER(?) AND LOWER(city) = LOWER(?) LIMIT 1',
    [entry.name, entry.city]
  );

  if (existing.length > 0) {
    return existing[0].id;
  }

  const sql = isPostgres()
    ? `INSERT INTO hospitals (
        name, city, locality, address, contact_number, emergency_number, website,
        google_place_id, latitude, longitude, rating, review_count, rating_source,
        verification_status, data_source, last_verified_date, cashless_insurance_available,
        emergency_24x7, icu_beds_count
      ) VALUES (?, ?, ?, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, NULL, 'pending', 'owner_reference', NULL, FALSE, FALSE, 0)
      ON CONFLICT (name, locality, city) DO NOTHING`
    : `INSERT IGNORE INTO hospitals (
        name, city, locality, address, contact_number, emergency_number, website,
        google_place_id, latitude, longitude, rating, review_count, rating_source,
        verification_status, data_source, last_verified_date, cashless_insurance_available,
        emergency_24x7, icu_beds_count
      ) VALUES (?, ?, ?, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, NULL, 'pending', 'owner_reference', NULL, FALSE, FALSE, 0)`;

  const [res] = await query(sql, [entry.name, entry.city, entry.locality]);
  if (res.insertId) return res.insertId;

  const [refetched] = await query(
    'SELECT id FROM hospitals WHERE LOWER(name) = LOWER(?) AND LOWER(city) = LOWER(?) LIMIT 1',
    [entry.name, entry.city]
  );
  return refetched[0]?.id;
}

async function seedOwnerHospitalFees(closePool = true) {
  const usePg = isPostgres();

  try {
    for (const entry of OWNER_HOSPITAL_FEES) {
      const hospitalId = await upsertHospital(entry);
      if (!hospitalId) continue;

      // Upsert verified specialties without duplicating existing ones
      for (const spec of entry.specialties) {
        if (usePg) {
          await query(
            `INSERT INTO hospital_services (hospital_id, specialty_name, service_description)
             VALUES (?, ?, ?)
             ON CONFLICT (hospital_id, specialty_name)
             DO UPDATE SET service_description = COALESCE(hospital_services.service_description, EXCLUDED.service_description)`,
            [hospitalId, spec.name, spec.desc]
          );
        } else {
          await query(
            `INSERT INTO hospital_services (hospital_id, specialty_name, service_description)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE service_description = COALESCE(service_description, VALUES(service_description))`,
            [hospitalId, spec.name, spec.desc]
          );
        }
      }

      // Remove generic unpriced/placeholder rows for hospitals that now have explicit owner-provided fees
      await query(
        `DELETE FROM treatment_estimates
         WHERE hospital_id = ?
           AND (
             (treatment_name = 'General Medical Consultation' AND min_cost IS NULL)
             OR treatment_name = 'Specialist OPD Consultation'
           )`,
        [hospitalId]
      );

      // Upsert each owner-provided consultation / doctor fee
      for (const fee of entry.fees) {
        if (usePg) {
          await query(
            `INSERT INTO treatment_estimates (
              hospital_id, treatment_name, min_cost, max_cost, currency,
              price_source, verification_status, last_verified_date, notes
            ) VALUES (?, ?, ?, ?, 'INR', 'Owner Provided Fee Schedule', 'verified', '2026-12-06', ?)
            ON CONFLICT (hospital_id, treatment_name)
            DO UPDATE SET
              min_cost = EXCLUDED.min_cost,
              max_cost = EXCLUDED.max_cost,
              price_source = EXCLUDED.price_source,
              verification_status = EXCLUDED.verification_status,
              last_verified_date = EXCLUDED.last_verified_date,
              notes = EXCLUDED.notes`,
            [hospitalId, fee.treatment_name, fee.min_cost, fee.max_cost, fee.notes]
          );
        } else {
          await query(
            `INSERT INTO treatment_estimates (
              hospital_id, treatment_name, min_cost, max_cost, currency,
              price_source, verification_status, last_verified_date, notes
            ) VALUES (?, ?, ?, ?, 'INR', 'Owner Provided Fee Schedule', 'verified', '2026-12-06', ?)
            ON DUPLICATE KEY UPDATE
              min_cost = VALUES(min_cost),
              max_cost = VALUES(max_cost),
              price_source = VALUES(price_source),
              verification_status = VALUES(verification_status),
              last_verified_date = VALUES(last_verified_date),
              notes = VALUES(notes)`,
            [hospitalId, fee.treatment_name, fee.min_cost, fee.max_cost, fee.notes]
          );
        }
      }
    }

    console.log('✅ Owner-provided hospital specialties & doctor consultation fees synchronized.');
  } finally {
    if (closePool) {
      await pool.end();
    }
  }
}

if (require.main === module) {
  seedOwnerHospitalFees(true)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Failed syncing owner hospital fees:', err.message);
      process.exit(1);
    });
}

module.exports = { seedOwnerHospitalFees, OWNER_HOSPITAL_FEES };
