/**
 * MediWise Healthcare Platform
 * Hospital Finder & Recommendation Controller
 * Module: Phase 4
 */

const { query } = require('../config/db');
const { recommendHospitals, buildDirectionsUrl } = require('../services/recommendationEngine');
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
  const facilityDescMap = {};
  for (const s of services) {
    if (!servicesMap[s.hospital_id]) servicesMap[s.hospital_id] = [];
    servicesMap[s.hospital_id].push(s.specialty_name);
    if (s.service_description && String(s.service_description).trim()) {
      if (!facilityDescMap[s.hospital_id]) facilityDescMap[s.hospital_id] = [];
      facilityDescMap[s.hospital_id].push(s.service_description.trim());
    }
  }

  const treatmentsMap = {};
  for (const t of treatments) {
    if (!treatmentsMap[t.hospital_id]) treatmentsMap[t.hospital_id] = [];
    treatmentsMap[t.hospital_id].push(t);
  }

  return hospitals.map(h => {
    const derivedFacilities = [];
    if (h.emergency_24x7) derivedFacilities.push('24/7 Emergency');
    if (h.cashless_insurance_available) derivedFacilities.push('Cashless Insurance');
    if (h.icu_beds_count && Number(h.icu_beds_count) > 0) derivedFacilities.push(`ICU (${h.icu_beds_count} beds)`);
    if (facilityDescMap[h.id]) {
      for (const desc of facilityDescMap[h.id]) {
        if (!derivedFacilities.includes(desc)) derivedFacilities.push(desc);
      }
    }

    return {
      ...h,
      directionsUrl: buildDirectionsUrl(h),
      specialties: servicesMap[h.id] || [],
      facilities: derivedFacilities,
      treatment_estimates: treatmentsMap[h.id] || []
    };
  });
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
        address = COALESCE(address, ?),
        contact_number = COALESCE(contact_number, ?),
        website = COALESCE(website, ?),
        latitude = COALESCE(latitude, ?), 
        longitude = COALESCE(longitude, ?),
        rating = ?,
        review_count = ?,
        rating_source = 'Google Places Live API',
        verification_status = 'verified',
        last_verified_date = CURRENT_DATE
       WHERE id = ?`,
      [
        place.place_id,
        place.formatted_address || null,
        place.contact_number || null,
        place.website || null,
        place.latitude,
        place.longitude,
        place.rating,
        place.user_ratings_total,
        hospitalId
      ]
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

/**
 * @desc    Unified hospital search by location, medical condition, specialty, and verified budget
 * @route   GET /api/hospitals/search
 * @access  Public
 */
async function searchHospitals(req, res, next) {
  try {
    const {
      city,
      location,
      locality,
      specialty,
      condition,
      search,
      treatmentName,
      maxBudget,
      userLatitude,
      userLongitude,
      includeGooglePlaces
    } = req.query;

    const locationTerm = (location || locality || '').trim();
    const mappedSpecialties = condition
      ? googlePlacesService.mapConditionToSpecialties(condition)
      : (search ? googlePlacesService.mapConditionToSpecialties(search) : []);
    const targetSpecialty = specialty && specialty !== 'All' ? specialty.trim() : '';

    // Resolve user coordinates if location text provided but GPS coordinates are absent
    let resolvedLat = userLatitude ? parseFloat(userLatitude) : null;
    let resolvedLng = userLongitude ? parseFloat(userLongitude) : null;
    if ((!resolvedLat || !resolvedLng) && (locationTerm || (city && city !== 'All'))) {
      const geo = await googlePlacesService.geocodeLocation(locationTerm || city);
      if (geo) {
        resolvedLat = geo.lat;
        resolvedLng = geo.lng;
      }
    }

    let sql = `
      SELECT DISTINCT h.*
      FROM hospitals h
      LEFT JOIN hospital_services hs ON h.id = hs.hospital_id
      WHERE 1=1
    `;
    const params = [];

    if (city && city !== 'All') {
      sql += ' AND LOWER(h.city) = LOWER(?)';
      params.push(city.trim());
    }

    if (locationTerm) {
      const normalizedLoc = locationTerm.toLowerCase() === 'devanur' ? 'devenur' : locationTerm;
      sql += " AND (LOWER(h.locality) LIKE LOWER(?) OR LOWER(h.locality) LIKE LOWER(?) OR LOWER(h.city) LIKE LOWER(?) OR LOWER(h.name) LIKE LOWER(?) OR LOWER(COALESCE(h.address, '')) LIKE LOWER(?))";
      const term = `%${locationTerm}%`;
      const altTerm = `%${normalizedLoc}%`;
      params.push(term, altTerm, term, term, term);
    }

    const [rows] = await query(sql, params);
    let candidates = await attachHospitalMetadata(rows);

    // Optionally enrich with Google Places live results when GOOGLE_MAPS_API_KEY is configured
    let googlePlacesStatus = { enabled: googlePlacesService.isConfigured(), count: 0 };
    if (includeGooglePlaces === 'true' && googlePlacesService.isConfigured()) {
      const liveRes = await googlePlacesService.searchLiveHospitals({
        location: locationTerm,
        city,
        specialty: targetSpecialty,
        condition,
        lat: resolvedLat,
        lng: resolvedLng,
        limit: 8
      });

      if (liveRes.success && Array.isArray(liveRes.hospitals)) {
        const existingPlaceIds = new Set(candidates.map((h) => h.google_place_id).filter(Boolean));
        const existingNames = new Set(candidates.map((h) => h.name.toLowerCase()));
        const uniqueLive = liveRes.hospitals.filter(
          (lp) => !existingPlaceIds.has(lp.google_place_id) && !existingNames.has(lp.name.toLowerCase())
        );
        candidates = candidates.concat(uniqueLive.map((u) => ({ ...u, directionsUrl: buildDirectionsUrl(u) })));
        googlePlacesStatus.count = uniqueLive.length;
      } else if (liveRes.reason) {
        googlePlacesStatus.reason = liveRes.reason;
      }
    }

    const recommendations = recommendHospitals(candidates, {
      city,
      locality: locationTerm,
      location: locationTerm,
      specialty: targetSpecialty,
      condition,
      search,
      treatmentName,
      maxBudget,
      userLatitude: resolvedLat,
      userLongitude: resolvedLng
    });

    const combined = [
      ...recommendations.results.within_budget,
      ...recommendations.results.slightly_above_budget,
      ...(recommendations.results.above_budget || []),
      ...recommendations.results.price_unavailable
    ];

    res.status(200).json({
      success: true,
      count: combined.length,
      mappedSpecialties,
      searchCenter: resolvedLat && resolvedLng ? { lat: resolvedLat, lng: resolvedLng } : null,
      googlePlaces: googlePlacesStatus,
      criteria: recommendations.criteria,
      results: recommendations.results,
      data: combined
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getHospitals,
  getRecommendations,
  searchHospitals,
  getHospitalById,
  getCitiesAndLocalities,
  getSpecialties,
  getHospitalTreatments,
  syncGooglePlaces
};
