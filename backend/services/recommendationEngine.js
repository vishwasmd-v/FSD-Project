/**
 * MediWise Healthcare Platform
 * Transparent Hospital Recommendation & Budget Matching Engine
 * Module: Phase 4
 *
 * Recommendation Criteria:
 * 1. Specialty match (does the hospital support the patient's medical need).
 * 2. Budget compatibility (within budget, slightly above, or price unavailable).
 * 3. Hospital verification status (pending vs verified).
 * 4. Distance / proximity (calculated via Haversine if reliable coordinates exist).
 * 5. Transparent rationale generation (explains WHY each hospital is categorized).
 *
 * Safety Rules:
 * - Never claims the cheapest hospital is medically superior.
 * - Sourced treatment prices strictly respected.
 * - Missing prices clearly displayed as "Price not available – Contact hospital".
 */

const googlePlacesService = require('./googlePlacesService');

/**
 * Calculates straight-line distance in kilometers between two GPS coordinates using Haversine formula
 */
function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function buildDirectionsUrl(hospital) {
  if (hospital.google_maps_url) return hospital.google_maps_url;
  if (hospital.latitude && hospital.longitude) {
    return `https://www.google.com/maps/dir/?api=1&destination=${hospital.latitude},${hospital.longitude}${hospital.google_place_id ? `&destination_place_id=${encodeURIComponent(hospital.google_place_id)}` : ''}`;
  }
  const dest = encodeURIComponent(`${hospital.name}, ${hospital.locality || ''}, ${hospital.city || 'Karnataka'}, India`);
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}${hospital.google_place_id ? `&destination_place_id=${encodeURIComponent(hospital.google_place_id)}` : ''}`;
}

/**
 * Evaluates and ranks hospitals against user budget, condition, location, and clinical criteria
 * @param {Array} hospitals - List of hospital records from MySQL / Google Places
 * @param {object} criteria - Search and budget criteria
 * @returns {object} Categorized recommendations with transparent explanations
 */
function recommendHospitals(hospitals, criteria) {
  const {
    city,
    locality,
    location,
    specialty,
    condition,
    treatmentName,
    maxBudget,
    userLatitude,
    userLongitude
  } = criteria;

  const targetLocality = locality || location || '';
  const budgetLimit = maxBudget ? parseFloat(maxBudget) : null;
  const mappedSpecialties = condition ? googlePlacesService.mapConditionToSpecialties(condition) : [];
  const requestedSpecialties = specialty && specialty !== 'All'
    ? [specialty]
    : mappedSpecialties;

  const categorized = {
    within_budget: [],
    slightly_above_budget: [],
    price_unavailable: []
  };

  for (const hospital of hospitals) {
    // 1. Specialty / medical condition match check
    const matchesSpecialty =
      requestedSpecialties.length === 0 ||
      (hospital.specialties &&
        hospital.specialties.some((s) =>
          requestedSpecialties.some((reqSpec) => s.toLowerCase().includes(reqSpec.toLowerCase()))
        ));

    if (requestedSpecialties.length > 0 && !matchesSpecialty) {
      continue;
    }

    // 2. Locality preference check
    const isPreferredLocality = targetLocality && hospital.locality &&
      (hospital.locality.toLowerCase().includes(targetLocality.toLowerCase()) ||
       (hospital.address && hospital.address.toLowerCase().includes(targetLocality.toLowerCase())));

    // 3. Distance calculation
    const distanceKm = calculateHaversineDistance(
      userLatitude, userLongitude,
      hospital.latitude, hospital.longitude
    );

    const directionsUrl = buildDirectionsUrl(hospital);

    // 4. Treatment pricing evaluation
    // Find matching treatment estimate or general consultation
    let matchingTreatment = null;
    const estimates = hospital.treatment_estimates || [];
    if (treatmentName) {
      matchingTreatment = estimates.find(
        t => t.treatment_name.toLowerCase().includes(treatmentName.toLowerCase())
      ) || null;
    } else {
      // If no specific treatment requested, prefer estimates that have an actual min_cost
      matchingTreatment = estimates.find(t => t.min_cost !== null) || estimates[0] || null;
    }

    const minCost = matchingTreatment?.min_cost ? parseFloat(matchingTreatment.min_cost) : null;
    const maxCost = matchingTreatment?.max_cost ? parseFloat(matchingTreatment.max_cost) : null;
    const priceSource = matchingTreatment?.price_source || 'Price not available – Contact hospital';
    const isPriceVerified = matchingTreatment?.verification_status === 'verified';

    // 5. Build transparent rationale
    const rationalePoints = [];

    if (specialty && matchesSpecialty) {
      rationalePoints.push(`Matches your required medical department (${specialty})`);
    } else {
      rationalePoints.push(`Empanelled facility in ${hospital.city} (${hospital.locality})`);
    }

    if (isPreferredLocality) {
      rationalePoints.push(`Located directly in your preferred locality (${hospital.locality})`);
    } else if (distanceKm !== null) {
      rationalePoints.push(`Estimated distance: ~${distanceKm} km from your location`);
    }

    if (hospital.verification_status === 'pending') {
      rationalePoints.push('Hospital directory details are pending official verification');
    }

    // Categorize by budget
    if (budgetLimit === null || minCost === null) {
      // No budget specified or price is not yet available
      rationalePoints.push('Official treatment tariff is unverified or unavailable - please contact the hospital directly for quotations.');
      
      categorized.price_unavailable.push({
        ...hospital,
        distanceKm,
        directionsUrl,
        matchedTreatment: matchingTreatment?.treatment_name || 'General Medical Consultation',
        priceCategory: 'price_unavailable',
        displayPrice: 'Price not available – Contact hospital',
        priceSource,
        isPriceVerified: false,
        recommendationRationale: rationalePoints.join('. ') + '.'
      });
    } else if (minCost <= budgetLimit) {
      // Within budget
      const savings = Math.round(budgetLimit - minCost);
      rationalePoints.push(`Estimated starting tariff (₹${minCost}) is within your specified budget of ₹${budgetLimit} (₹${savings} headroom).`);
      
      categorized.within_budget.push({
        ...hospital,
        distanceKm,
        directionsUrl,
        matchedTreatment: matchingTreatment.treatment_name,
        priceCategory: 'within_budget',
        minCost,
        maxCost,
        displayPrice: `₹${minCost}${maxCost ? ' - ₹' + maxCost : ''}`,
        priceSource,
        isPriceVerified,
        recommendationRationale: rationalePoints.join('. ') + '.'
      });
    } else if (minCost <= budgetLimit * 1.25) {
      // Slightly above budget (within 25%)
      const excess = Math.round(minCost - budgetLimit);
      rationalePoints.push(`Starting tariff (₹${minCost}) is slightly above your budget by ₹${excess} (approx. ${Math.round((excess / budgetLimit) * 100)}%).`);
      
      categorized.slightly_above_budget.push({
        ...hospital,
        distanceKm,
        directionsUrl,
        matchedTreatment: matchingTreatment.treatment_name,
        priceCategory: 'slightly_above_budget',
        minCost,
        maxCost,
        displayPrice: `₹${minCost}${maxCost ? ' - ₹' + maxCost : ''}`,
        priceSource,
        isPriceVerified,
        recommendationRationale: rationalePoints.join('. ') + '.'
      });
    } else {
      // Exceeds budget significantly, include in price_unavailable or secondary group with clear disclaimer
      rationalePoints.push(`Starting tariff (₹${minCost}) exceeds your current budget limit of ₹${budgetLimit}.`);
      
      categorized.price_unavailable.push({
        ...hospital,
        distanceKm,
        directionsUrl,
        matchedTreatment: matchingTreatment.treatment_name,
        priceCategory: 'above_budget',
        minCost,
        maxCost,
        displayPrice: `₹${minCost}${maxCost ? ' - ₹' + maxCost : ''}`,
        priceSource,
        isPriceVerified,
        recommendationRationale: rationalePoints.join('. ') + '.'
      });
    }
  }

  // Sort within groups by locality preference, shortest distance, rating (if sourced), or name
  const sortComparator = (a, b) => {
    const aLocMatch = targetLocality && a.locality && a.locality.toLowerCase().includes(targetLocality.toLowerCase());
    const bLocMatch = targetLocality && b.locality && b.locality.toLowerCase().includes(targetLocality.toLowerCase());
    if (aLocMatch && !bLocMatch) return -1;
    if (bLocMatch && !aLocMatch) return 1;
    if (a.distanceKm !== null && b.distanceKm !== null && a.distanceKm !== b.distanceKm) {
      return a.distanceKm - b.distanceKm;
    }
    if (a.rating && b.rating && a.rating !== b.rating) return b.rating - a.rating;
    return a.name.localeCompare(b.name);
  };

  categorized.within_budget.sort(sortComparator);
  categorized.slightly_above_budget.sort(sortComparator);
  categorized.price_unavailable.sort(sortComparator);

  return {
    totalEvaluated: hospitals.length,
    criteria: {
      city: city || 'All Cities',
      locality: targetLocality || 'All Localities',
      specialty: specialty || 'All Specialties',
      condition: condition || null,
      mappedSpecialties,
      maxBudget: budgetLimit ? `₹${budgetLimit}` : 'Not Specified'
    },
    results: categorized
  };
}

module.exports = {
  recommendHospitals,
  calculateHaversineDistance,
  buildDirectionsUrl
};
