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

function specialtyMatchesTerm(candidateText, requestedSpecialties = []) {
  if (!requestedSpecialties || requestedSpecialties.length === 0) return true;
  const text = String(candidateText || '').toLowerCase();
  if (!text) return false;

  return requestedSpecialties.some((reqSpec) => {
    const reqLower = String(reqSpec || '').toLowerCase().trim();
    if (!reqLower) return false;
    if (text.includes(reqLower)) return true;

    // Group clinically equivalent specialty names (e.g., General Medicine <-> Internal Medicine)
    if ((reqLower.includes('general medicine') || reqLower.includes('internal medicine') || reqLower.includes('general practitioner')) &&
        (text.includes('general medicine') || text.includes('internal medicine') || text.includes('general practitioner'))) {
      return true;
    }
    if ((reqLower.includes('general surgery') || reqLower.includes('gi surgery')) &&
        (text.includes('general surgery') || text.includes('gi surgery') || text.includes('laparoscopic') || text.includes('bariatric'))) {
      return true;
    }
    if ((reqLower.includes('cardiology') || reqLower.includes('cardiothoracic')) &&
        (text.includes('cardiology') || text.includes('cardiothoracic'))) {
      return true;
    }
    if (reqLower.includes('gynecology') && text.includes('gynecology')) return true;
    if (reqLower.includes('oncology') && text.includes('oncology')) return true;
    if (reqLower.includes('pulmonolog') && text.includes('pulmonolog')) return true;
    if ((reqLower.includes('dentist') || reqLower.includes('dental')) && (text.includes('dentist') || text.includes('dental'))) return true;
    if (reqLower.includes('nephrolog') && text.includes('nephrolog')) return true;
    if (reqLower.includes('urolog') && text.includes('urolog')) return true;
    if (reqLower.includes('psych') && text.includes('psych')) return true;
    if (reqLower.includes('orthoped') && text.includes('orthoped')) return true;
    if (reqLower.includes('neuro') && text.includes('neuro')) return true;
    return false;
  });
}

function parseFeeMetadata(estimate, requestedSpecialties, budgetLimit) {
  const minCost = estimate.min_cost !== null && estimate.min_cost !== undefined ? parseFloat(estimate.min_cost) : null;
  const maxCost = estimate.max_cost !== null && estimate.max_cost !== undefined ? parseFloat(estimate.max_cost) : null;
  const notes = String(estimate.notes || '');

  const deptMatch = notes.match(/Department:\s*([^|]+)/i);
  const docMatch = notes.match(/Doctor:\s*([^|]+)/i);

  let department = deptMatch ? deptMatch[1].trim() : '';
  let doctorName = docMatch ? docMatch[1].trim() : null;

  if (!department && estimate.treatment_name) {
    const parts = String(estimate.treatment_name).split(/\s+—\s+|\s+-\s+/);
    department = parts[0].trim();
    if (!doctorName && parts[1] && /^(Dr\.|Ms\.)/i.test(parts[1].trim())) {
      doctorName = parts[1].trim();
    }
  }

  const displayFee =
    minCost !== null
      ? `₹${minCost}${maxCost !== null && maxCost !== minCost ? ` – ₹${maxCost}` : ''}`
      : 'Contact hospital for consultation fees';

  const searchHaystack = `${estimate.treatment_name || ''} ${department} ${doctorName || ''} ${notes}`;
  const matchesSearch = specialtyMatchesTerm(searchHaystack, requestedSpecialties);
  const isGeneralSpecialtyRange = /General\s*\/\s*Surgical\s*\/\s*Specialty|General\s*&\s*Specialty Consultation|Urology\s*&\s*Specialty OPD|Standard Outpatient Consultation|General OPD\s*&/i.test(
    estimate.treatment_name || ''
  );
  const withinBudget = budgetLimit === null || (minCost !== null && minCost <= budgetLimit);

  return {
    treatmentName: estimate.treatment_name,
    department: department || estimate.treatment_name,
    doctorName,
    minCost,
    maxCost,
    displayFee,
    withinBudget,
    matchesSearch,
    isGeneralSpecialtyRange,
    priceSource: estimate.price_source || 'Owner Provided Fee Schedule',
    notes,
  };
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
    search,
    treatmentName,
    maxBudget,
    userLatitude,
    userLongitude
  } = criteria;

  const targetLocality = locality || location || '';
  const searchTerm = String(search || '').trim();
  const budgetLimit = maxBudget ? parseFloat(maxBudget) : null;
  const mappedSpecialties = condition ? googlePlacesService.mapConditionToSpecialties(condition) : [];
  const searchMappedSpecialties = searchTerm ? googlePlacesService.mapConditionToSpecialties(searchTerm) : [];
  const requestedSpecialties = specialty && specialty !== 'All'
    ? [specialty]
    : (mappedSpecialties.length > 0 ? mappedSpecialties : []);
  const feeMatchSpecialties = requestedSpecialties.length > 0 ? requestedSpecialties : searchMappedSpecialties;

  const categorized = {
    within_budget: [],
    slightly_above_budget: [],
    above_budget: [],
    price_unavailable: []
  };

  for (const hospital of hospitals) {
    const estimates = hospital.treatment_estimates || [];
    const parsedFees = estimates
      .filter((t) => t.min_cost !== null && t.min_cost !== undefined)
      .map((t) => parseFeeMetadata(t, feeMatchSpecialties, budgetLimit));

    // Order individual consultation fees cleanly: matching specialty first, within budget first, lowest fee first
    parsedFees.sort((a, b) => {
      if (a.matchesSearch !== b.matchesSearch) return a.matchesSearch ? -1 : 1;
      if (budgetLimit !== null && a.withinBudget !== b.withinBudget) return a.withinBudget ? -1 : 1;
      return (a.minCost ?? 999999) - (b.minCost ?? 999999);
    });

    // 1. Specialty / medical condition match check
    const matchesHospitalSpecialties =
      requestedSpecialties.length === 0 ||
      (hospital.specialties && hospital.specialties.some((s) => specialtyMatchesTerm(s, requestedSpecialties))) ||
      parsedFees.some((f) => f.matchesSearch);

    // If condition was entered cleanly with no predefined keyword, match substring directly against specialties / fees
    const rawConditionLower = String(condition || '').toLowerCase().trim();
    const matchesRawCondition =
      !rawConditionLower ||
      requestedSpecialties.length > 0 ||
      (hospital.specialties && hospital.specialties.some((s) => s.toLowerCase().includes(rawConditionLower))) ||
      parsedFees.some((f) => `${f.treatmentName} ${f.department} ${f.notes}`.toLowerCase().includes(rawConditionLower));

    if ((requestedSpecialties.length > 0 && !matchesHospitalSpecialties) || !matchesRawCondition) {
      continue;
    }

    // Optional free-text search match (hospital name, locality, specialty, doctor name, or mapped disease)
    if (searchTerm) {
      const sLower = searchTerm.toLowerCase();
      const matchesNameOrLoc =
        (hospital.name && hospital.name.toLowerCase().includes(sLower)) ||
        (hospital.locality && hospital.locality.toLowerCase().includes(sLower)) ||
        (hospital.address && hospital.address.toLowerCase().includes(sLower));
      const matchesSpec =
        (hospital.specialties && hospital.specialties.some((s) => s.toLowerCase().includes(sLower))) ||
        (searchMappedSpecialties.length > 0 &&
          ((hospital.specialties && hospital.specialties.some((s) => specialtyMatchesTerm(s, searchMappedSpecialties))) ||
            parsedFees.some((f) => specialtyMatchesTerm(`${f.treatmentName} ${f.department}`, searchMappedSpecialties))));
      const matchesDoctorOrFee = parsedFees.some(
        (f) =>
          (f.doctorName && f.doctorName.toLowerCase().includes(sLower)) ||
          f.treatmentName.toLowerCase().includes(sLower) ||
          f.department.toLowerCase().includes(sLower)
      );
      if (!matchesNameOrLoc && !matchesSpec && !matchesDoctorOrFee) {
        continue;
      }
    }

    const matchesSpecialty = matchesHospitalSpecialties;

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

    // 4. Treatment pricing evaluation: prioritize specialty-matching & within-budget fees first
    let matchingFeeOption = null;
    if (treatmentName) {
      matchingFeeOption =
        parsedFees.find((f) => f.treatmentName.toLowerCase().includes(treatmentName.toLowerCase())) || null;
    } else if (parsedFees.length > 0) {
      if (feeMatchSpecialties.length > 0) {
        matchingFeeOption =
          parsedFees.find((f) => f.matchesSearch) ||
          parsedFees.find((f) => f.isGeneralSpecialtyRange) ||
          null;
      } else {
        matchingFeeOption = parsedFees[0];
      }
    }

    const minCost = matchingFeeOption ? matchingFeeOption.minCost : null;
    const maxCost = matchingFeeOption ? matchingFeeOption.maxCost : null;
    const priceSource = matchingFeeOption?.priceSource || estimates[0]?.price_source || 'Price not available – Contact hospital';
    const isPriceVerified = Boolean(matchingFeeOption);

    // Build matched/relevant specialties first so UI cards prioritize searched specialties
    const hospitalSpecs = Array.isArray(hospital.specialties) ? hospital.specialties : [];
    const relevantSpecialties = feeMatchSpecialties.length > 0
      ? [
          ...hospitalSpecs.filter((s) => specialtyMatchesTerm(s, feeMatchSpecialties)),
          ...hospitalSpecs.filter((s) => !specialtyMatchesTerm(s, feeMatchSpecialties)),
        ]
      : hospitalSpecs;

    // Display strictly matching consultation options for the searched specialty (never unrelated department fees)
    const consultationOptions = feeMatchSpecialties.length > 0
      ? parsedFees.filter((f) => f.matchesSearch || f.isGeneralSpecialtyRange)
      : parsedFees;

    // 5. Build transparent rationale
    const rationalePoints = [];

    if ((specialty || condition) && matchesSpecialty) {
      rationalePoints.push(
        `Matches your required medical department (${relevantSpecialties[0] || specialty || condition})`
      );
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

    const commonFields = {
      ...hospital,
      specialties: relevantSpecialties,
      relevantSpecialties,
      consultationOptions,
      facilities: Array.isArray(hospital.facilities) ? hospital.facilities : [],
      distanceKm,
      directionsUrl,
      matchedTreatment: matchingFeeOption?.treatmentName || estimates[0]?.treatment_name || 'General Medical Consultation',
    };

    // Categorize by budget
    if (budgetLimit === null || minCost === null) {
      if (minCost === null) {
        rationalePoints.push('Official treatment tariff is unverified or unavailable - please contact the hospital directly for quotations.');
      }

      categorized.price_unavailable.push({
        ...commonFields,
        priceCategory: 'price_unavailable',
        minCost,
        maxCost,
        displayPrice:
          minCost !== null
            ? `₹${minCost}${maxCost && maxCost !== minCost ? ' - ₹' + maxCost : ''}`
            : 'Price not available – Contact hospital',
        priceSource,
        isPriceVerified,
        recommendationRationale: rationalePoints.join('. ') + '.'
      });
    } else if (minCost <= budgetLimit) {
      const savings = Math.round(budgetLimit - minCost);
      rationalePoints.push(`Estimated starting tariff (₹${minCost}) is within your specified budget of ₹${budgetLimit} (₹${savings} headroom).`);

      categorized.within_budget.push({
        ...commonFields,
        priceCategory: 'within_budget',
        minCost,
        maxCost,
        displayPrice: `₹${minCost}${maxCost && maxCost !== minCost ? ' - ₹' + maxCost : ''}`,
        priceSource,
        isPriceVerified,
        recommendationRationale: rationalePoints.join('. ') + '.'
      });
    } else if (minCost <= budgetLimit * 1.25) {
      const excess = Math.round(minCost - budgetLimit);
      rationalePoints.push(`Starting tariff (₹${minCost}) is slightly above your budget by ₹${excess} (approx. ${Math.round((excess / budgetLimit) * 100)}%).`);

      categorized.slightly_above_budget.push({
        ...commonFields,
        priceCategory: 'slightly_above_budget',
        minCost,
        maxCost,
        displayPrice: `₹${minCost}${maxCost && maxCost !== minCost ? ' - ₹' + maxCost : ''}`,
        priceSource,
        isPriceVerified,
        recommendationRationale: rationalePoints.join('. ') + '.'
      });
    } else {
      rationalePoints.push(`Starting tariff (₹${minCost}) exceeds your current budget limit of ₹${budgetLimit}.`);

      categorized.above_budget.push({
        ...commonFields,
        priceCategory: 'above_budget',
        minCost,
        maxCost,
        displayPrice: `₹${minCost}${maxCost && maxCost !== minCost ? ' - ₹' + maxCost : ''}`,
        priceSource,
        isPriceVerified,
        recommendationRationale: rationalePoints.join('. ') + '.'
      });
    }
  }

  // Prioritize within-budget cost/options first when budget is supplied, then locality, distance, rating, and name
  const sortComparator = (a, b) => {
    const aLocMatch = targetLocality && a.locality && a.locality.toLowerCase().includes(targetLocality.toLowerCase());
    const bLocMatch = targetLocality && b.locality && b.locality.toLowerCase().includes(targetLocality.toLowerCase());
    if (aLocMatch && !bLocMatch) return -1;
    if (bLocMatch && !aLocMatch) return 1;
    if (budgetLimit !== null && a.minCost !== null && b.minCost !== null && a.minCost !== b.minCost) {
      return a.minCost - b.minCost;
    }
    if (a.distanceKm !== null && b.distanceKm !== null && a.distanceKm !== b.distanceKm) {
      return a.distanceKm - b.distanceKm;
    }
    if (a.rating && b.rating && a.rating !== b.rating) return b.rating - a.rating;
    return a.name.localeCompare(b.name);
  };

  categorized.within_budget.sort(sortComparator);
  categorized.slightly_above_budget.sort(sortComparator);
  categorized.above_budget.sort(sortComparator);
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
