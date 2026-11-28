/**
 * MediWise Healthcare Platform
 * Hospital Finder & Recommendation Controller
 * Module: Phase 4
 */

const { query } = require('../config/db');
const { recommendHospitals } = require('../services/recommendationEngine');
const googlePlacesService = require('../services/googlePlacesService');

/**
 * Helper to attach services and treatment estimates to hospital records
 */
async function attachHospitalMetadata(hospitals) {
  if (!hospitals || hospitals.length === 0) return [];

  const hospitalIds = hospitals.map(h => h.id);
  const placeholders = hospitalIds.map(() => '?').join(',');

  // 1. Fetch services
  const [services] = await query(
    `SELECT hospital_id, specialty_name, service_description FROM hospital_services WHERE hospital_id IN (${placeholders})`,
    hospitalIds
  );

  // 2. Fetch treatment estimates
  const [treatments] = await query(
    `SELECT hospital_id, treatment_name, min_cost, max_cost, currency, price_source, verification_status, last_verified_date, notes FROM treatment_estimates WHERE hospital_id IN (${placeholders})`,
    hospitalIds
  );

  // Map into hospital objects
  const servicesMap = {};
  for (const s of services) {
    if (!servicesMap[s.hospital_id]) servicesMap[s.hospital_id] = [];
    servicesMap[s.hospital_id].push(s.specialty_name);
  }

  const treatmentsMap = {};
  for (const t of treatments) {
    if (!treatmentsMap[t.hospital_id]) treatmentsMap[t.hospital_id] = [];
    treatmentsMap[t.hospital_id].push(t);
  }

  return hospitals.map(h => ({
    ...h,
    specialties: servicesMap[h.id] || [],
    treatment_estimates: treatmentsMap[h.id] || []
  }));
}

/**
 * @desc    Get all hospitals with filtering & search
 * @route   GET /api/hospitals
 * @access  Public
 */
async function getHospitals(req, res, next) {
  try {
    const { city, locality, specialty, search, verification_status } = req.query;

    let sql = `
      SELECT DISTINCT h.* 
      FROM hospitals h
      LEFT JOIN hospital_services hs ON h.id = hs.hospital_id
      WHERE 1=1
    `;
    const params = [];

    if (city) {
      sql += ' AND LOWER(h.city) = LOWER(?)';
      params.push(city.trim());
    }

    if (locality) {
      sql += ' AND LOWER(h.locality) LIKE LOWER(?)';
      params.push(`%${locality.trim()}%`);
    }

    if (verification_status) {
      sql += ' AND h.verification_status = ?';
      params.push(verification_status.trim());
    }

    if (specialty) {
      sql += ' AND LOWER(hs.specialty_name) LIKE LOWER(?)';
      params.push(`%${specialty.trim()}%`);
    }

    if (search) {
      sql += ' AND (LOWER(h.name) LIKE LOWER(?) OR LOWER(h.locality) LIKE LOWER(?) OR LOWER(hs.specialty_name) LIKE LOWER(?))';
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    sql += ' ORDER BY h.city ASC, h.name ASC';

    const [rows] = await query(sql, params);
    const enriched = await attachHospitalMetadata(rows);

    res.status(200).json({
      success: true,
      count: enriched.length,
      data: enriched
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Get budget-based hospital recommendations
 * @route   GET /api/hospitals/recommendations
 * @access  Public
 */
async function getRecommendations(req, res, next) {
  try {
    const { city, locality, specialty, treatmentName, maxBudget, userLatitude, userLongitude } = req.query;

    let sql = `
      SELECT DISTINCT h.* 
      FROM hospitals h
      LEFT JOIN hospital_services hs ON h.id = hs.hospital_id
      WHERE 1=1
    `;
    const params = [];

    if (city) {
      sql += ' AND LOWER(h.city) = LOWER(?)';
      params.push(city.trim());
    }

    if (specialty) {
      sql += ' AND LOWER(hs.specialty_name) LIKE LOWER(?)';
      params.push(`%${specialty.trim()}%`);
    }

    const [rows] = await query(sql, params);
    const enriched = await attachHospitalMetadata(rows);

    const recommendationOutput = recommendHospitals(enriched, {
      city,
      locality,
      specialty,
      treatmentName,
      maxBudget,
      userLatitude: userLatitude ? parseFloat(userLatitude) : null,
      userLongitude: userLongitude ? parseFloat(userLongitude) : null
    });

    res.status(200).json({
      success: true,
      ...recommendationOutput
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Get single hospital by ID
 * @route   GET /api/hospitals/:id
 * @access  Public
 */
async function getHospitalById(req, res, next) {
  try {
    const hospitalId = parseInt(req.params.id, 10);
    if (isNaN(hospitalId)) {
      return res.status(400).json({ success: false, message: 'Invalid hospital ID.' });
    }

    const [rows] = await query('SELECT * FROM hospitals WHERE id = ?', [hospitalId]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Hospital not found.' });
    }

    const [enriched] = await attachHospitalMetadata(rows);

    // Fetch verified reviews
    const [reviews] = await query(
      'SELECT id, author_name, rating, comment, review_source, review_date, is_verified FROM hospital_reviews WHERE hospital_id = ? ORDER BY review_date DESC',
      [hospitalId]
    );

    res.status(200).json({
      success: true,
      data: {
        ...enriched,
        reviews
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Get distinct cities and localities
 * @route   GET /api/hospitals/directory/cities
 * @access  Public
 */
async function getCitiesAndLocalities(req, res, next) {
  try {
    const [rows] = await query('SELECT city, locality FROM hospitals ORDER BY city, locality');

    const cityMap = {};
    for (const r of rows) {
      if (!cityMap[r.city]) cityMap[r.city] = new Set();
      cityMap[r.city].add(r.locality);
    }

    const formatted = Object.keys(cityMap).map(city => ({
      city,
      localities: Array.from(cityMap[city])
    }));

    res.status(200).json({
      success: true,
      data: formatted
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Get list of available clinical specialties
 * @route   GET /api/hospitals/directory/specialties
 * @access  Public
 */
async function getSpecialties(req, res, next) {
  try {
    const [rows] = await query('SELECT DISTINCT specialty_name FROM hospital_services ORDER BY specialty_name ASC');
    res.status(200).json({
      success: true,
      data: rows.map(r => r.specialty_name)
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Get treatment estimates for a hospital
 * @route   GET /api/hospitals/:id/treatments
 * @access  Public
 */
async function getHospitalTreatments(req, res, next) {
  try {
    const hospitalId = parseInt(req.params.id, 10);
    const [rows] = await query(
      'SELECT * FROM treatment_estimates WHERE hospital_id = ?',
      [hospitalId]
    );

    res.status(200).json({
      success: true,
      data: rows.map(t => ({
        ...t,
        display_cost: t.min_cost !== null 
          ? `₹${t.min_cost}${t.max_cost ? ' - ₹' + t.max_cost : ''}` 
          : 'Price not available – Contact hospital'
      }))
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Sync / Enrich place data from Google Places API
 * @route   POST /api/hospitals/:id/sync-places
 * @access  Private (Admin / Hospital Admin)
 */
async function syncGooglePlaces(req, res, next) {
  try {
    const hospitalId = parseInt(req.params.id, 10);
    const [rows] = await query('SELECT * FROM hospitals WHERE id = ?', [hospitalId]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Hospital not found.' });
    }

    const hospital = rows[0];
    const placesResult = await googlePlacesService.findHospitalPlace(
      hospital.name, hospital.locality, hospital.city
    );

    if (!placesResult.success) {
      return res.status(200).json({
        success: false,
        message: placesResult.reason,
        currentHospital: hospital
      });
    }

    const place = placesResult.data;
    await query(
      `UPDATE hospitals SET 
        google_place_id = ?, 
        latitude = COALESCE(latitude, ?), 
        longitude = COALESCE(longitude, ?),
        rating = ?,
        review_count = ?,
        rating_source = 'Google Places Live API'
       WHERE id = ?`,
      [place.place_id, place.latitude, place.longitude, place.rating, place.user_ratings_total, hospitalId]
    );

    res.status(200).json({
      success: true,
      message: 'Hospital details enriched from Google Places API.',
      data: place
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getHospitals,
  getRecommendations,
  getHospitalById,
  getCitiesAndLocalities,
  getSpecialties,
  getHospitalTreatments,
  syncGooglePlaces
};
