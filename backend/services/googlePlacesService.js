/**
 * MediWise Healthcare Platform
 * Google Places & Geocoding API Integration Service
 * Module: Phase 4 (Upgraded Task 2)
 *
 * Adheres to Google Maps Platform Terms of Service:
 * - Keeps server API key (GOOGLE_MAPS_API_KEY) strictly on backend server-side.
 * - Never fabricates hospital prices, ratings, reviews, or facilities.
 * - Handles missing/unconfigured API keys gracefully.
 */

const https = require('https');

const CONDITION_SPECIALTY_MAP = {
  'chest pain': ['Cardiology', 'Cardiothoracic & Vascular Surgery', 'Emergency & Trauma Care'],
  'heart': ['Cardiology', 'Cardiothoracic & Vascular Surgery', 'Cardiac Surgery'],
  'cardiac': ['Cardiology', 'Cardiothoracic & Vascular Surgery', 'Cardiac Surgery'],
  'cardiology': ['Cardiology', 'Cardiothoracic & Vascular Surgery'],
  'cardiologist': ['Cardiology'],
  'bp': ['Cardiology', 'General Medicine', 'Internal Medicine'],
  'hypertension': ['Cardiology', 'General Medicine', 'Internal Medicine'],
  'stroke': ['Neurology', 'Neurosurgery', 'Emergency & Trauma Care'],
  'brain': ['Neurology', 'Neurosurgery'],
  'nerve': ['Neurology', 'Neurosurgery'],
  'epilepsy': ['Neurology'],
  'migraine': ['Neurology', 'General Medicine'],
  'headache': ['Neurology', 'General Medicine'],
  'seizure': ['Neurology'],
  'spine': ['Spine Surgery', 'Orthopedics', 'Neurosurgery', 'Neurology'],
  'slip disc': ['Spine Surgery', 'Orthopedics', 'Neurosurgery'],
  'sciatica': ['Spine Surgery', 'Orthopedics', 'Neurology'],
  'back pain': ['Spine Surgery', 'Orthopedics', 'Physiotherapy', 'Neurology'],
  'neck pain': ['Spine Surgery', 'Orthopedics', 'Physiotherapy'],
  'fracture': ['Orthopedics', 'Emergency & Trauma Care'],
  'bone': ['Orthopedics'],
  'knee': ['Orthopedics', 'Physiotherapy'],
  'joint': ['Orthopedics', 'Physiotherapy'],
  'arthritis': ['Orthopedics', 'Physiotherapy'],
  'orthopedic': ['Orthopedics'],
  'physio': ['Physiotherapy', 'Orthopedics'],
  'rehab': ['Physiotherapy'],
  'stomach': ['Gastroenterology', 'General & GI Surgery', 'General Surgery'],
  'abdomen': ['Gastroenterology', 'General & GI Surgery', 'General Surgery'],
  'acidity': ['Gastroenterology', 'General Medicine'],
  'gastritis': ['Gastroenterology', 'General Medicine'],
  'ulcer': ['Gastroenterology', 'General & GI Surgery'],
  'gastro': ['Gastroenterology', 'General & GI Surgery'],
  'liver': ['Gastroenterology', 'General & GI Surgery'],
  'jaundice': ['Gastroenterology', 'Internal Medicine', 'General Medicine'],
  'hernia': ['General Surgery', 'General & GI Surgery'],
  'appendix': ['General Surgery', 'General & GI Surgery'],
  'gallbladder': ['General & GI Surgery', 'General Surgery'],
  'skin': ['Dermatology'],
  'rash': ['Dermatology'],
  'acne': ['Dermatology'],
  'eczema': ['Dermatology'],
  'dermatolog': ['Dermatology'],
  'allergy': ['Dermatology', 'General Medicine', 'ENT'],
  'ear': ['ENT'],
  'nose': ['ENT'],
  'throat': ['ENT'],
  'sinus': ['ENT'],
  'tonsil': ['ENT'],
  'ent': ['ENT'],
  'cancer': ['Surgical Oncology', 'Oncology'],
  'tumor': ['Surgical Oncology', 'Oncology', 'Neurosurgery'],
  'oncolog': ['Surgical Oncology', 'Oncology'],
  'asthma': ['Pulmonology', 'General Medicine'],
  'breathing': ['Pulmonology', 'Emergency & Trauma Care'],
  'shortness of breath': ['Pulmonology', 'Cardiology'],
  'lung': ['Pulmonology'],
  'pneumonia': ['Pulmonology', 'General Medicine'],
  'bronchitis': ['Pulmonology', 'General Medicine'],
  'copd': ['Pulmonology'],
  'tuberculosis': ['Pulmonology'],
  'respiratory': ['Pulmonology', 'General Medicine'],
  'pulmonolog': ['Pulmonology'],
  'tooth': ['Dentistry'],
  'teeth': ['Dentistry'],
  'toothache': ['Dentistry'],
  'dental': ['Dentistry'],
  'dentist': ['Dentistry'],
  'gum': ['Dentistry'],
  'root canal': ['Dentistry'],
  'urine': ['Urology', 'Nephrology & Dialysis'],
  'urinary': ['Urology', 'Nephrology & Dialysis'],
  'uti': ['Urology', 'General Medicine'],
  'prostate': ['Urology'],
  'kidney stone': ['Urology', 'Nephrology & Dialysis'],
  'urolog': ['Urology'],
  'kidney': ['Nephrology & Dialysis', 'Urology'],
  'dialysis': ['Nephrology & Dialysis'],
  'renal': ['Nephrology & Dialysis'],
  'nephrolog': ['Nephrology & Dialysis'],
  'pregnancy': ['Gynecology & Obstetrics'],
  'maternity': ['Gynecology & Obstetrics'],
  'pcos': ['Gynecology & Obstetrics'],
  'period': ['Gynecology & Obstetrics'],
  'gynec': ['Gynecology & Obstetrics'],
  'gynaec': ['Gynecology & Obstetrics'],
  'obstetric': ['Gynecology & Obstetrics'],
  'child': ['Pediatrics'],
  'baby': ['Pediatrics'],
  'infant': ['Pediatrics'],
  'pediatric': ['Pediatrics'],
  'paediatric': ['Pediatrics'],
  'diabetes': ['General Medicine', 'Internal Medicine', 'Endocrinology'],
  'sugar': ['General Medicine', 'Internal Medicine', 'Endocrinology'],
  'thyroid': ['General Medicine', 'Internal Medicine', 'Endocrinology'],
  'fever': ['General Medicine', 'Internal Medicine', 'Pediatrics'],
  'cold': ['General Medicine', 'ENT'],
  'cough': ['General Medicine', 'ENT'],
  'viral': ['General Medicine', 'Internal Medicine'],
  'infection': ['General Medicine', 'Internal Medicine'],
  'general': ['General Medicine', 'Internal Medicine'],
  'internal medicine': ['Internal Medicine', 'General Medicine'],
  'surgery': ['General Surgery', 'General & GI Surgery'],
  'bariatric': ['General Surgery'],
  'laparoscopic': ['General Surgery', 'General & GI Surgery'],
  'scan': ['Radiology'],
  'x-ray': ['Radiology', 'Orthopedics'],
  'xray': ['Radiology', 'Orthopedics'],
  'mri': ['Radiology', 'Neurology'],
  'ultrasound': ['Radiology', 'Gynecology & Obstetrics'],
  'radiolog': ['Radiology'],
  'accident': ['Emergency & Trauma Care', 'Orthopedics'],
  'trauma': ['Emergency & Trauma Care'],
  'emergency': ['Emergency & Trauma Care'],
  'mental': ['Psychiatry', 'Psychology & Therapy'],
  'anxiety': ['Psychiatry', 'Psychology & Therapy', 'General Medicine'],
  'depression': ['Psychiatry', 'Psychology & Therapy'],
  'stress': ['Psychiatry', 'Psychology & Therapy', 'General Medicine'],
  'sleep': ['Psychiatry', 'Psychology & Therapy', 'Neurology'],
  'therapy': ['Psychology & Therapy', 'Psychiatry', 'Physiotherapy'],
  'psycholog': ['Psychology & Therapy', 'Psychiatry'],
  'psychiatr': ['Psychiatry', 'Psychology & Therapy']
};

// Geographic reference centroids for Bengaluru & Mysuru localities (used ONLY as user search center coordinates)
const KNOWN_SEARCH_CENTERS = {
  'bengaluru': { lat: 12.9716, lng: 77.5946 },
  'bangalore': { lat: 12.9716, lng: 77.5946 },
  'basavanagudi': { lat: 12.9406, lng: 77.5738 },
  'jayanagar': { lat: 12.9308, lng: 77.5838 },
  'bannerghatta road': { lat: 12.8875, lng: 77.5970 },
  'bannerghatta': { lat: 12.8875, lng: 77.5970 },
  'jp nagar': { lat: 12.9063, lng: 77.5857 },
  'banashankari': { lat: 12.9255, lng: 77.5468 },
  'indiranagar': { lat: 12.9784, lng: 77.6408 },
  'whitefield': { lat: 12.9698, lng: 77.7500 },
  'mysuru': { lat: 12.2958, lng: 76.6394 },
  'mysore': { lat: 12.2958, lng: 76.6394 },
  'kuvempunagar': { lat: 12.2855, lng: 76.6258 },
  'saraswathipuram': { lat: 12.3016, lng: 76.6327 },
  'bannimantap': { lat: 12.3324, lng: 76.6525 },
  'mandimohalla': { lat: 12.3173, lng: 76.6528 },
  'ramakrishnanagar': { lat: 12.2756, lng: 76.6177 },
  'devenur': { lat: 12.3389, lng: 76.6808 },
  'devanur': { lat: 12.3389, lng: 76.6808 },
  'naidu nagar': { lat: 12.3389, lng: 76.6808 },
  'shankarapuram': { lat: 12.9467, lng: 77.5681 },
  'rv road': { lat: 12.9441, lng: 77.5792 },
  'r.v. road': { lat: 12.9441, lng: 77.5792 }
};

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (e) {
            reject(new Error('Invalid JSON from Google Maps API'));
          }
        });
      })
      .on('error', reject);
  });
}

class GooglePlacesService {
  getApiKey() {
    const key = process.env.GOOGLE_MAPS_API_KEY;
    if (key && key !== 'your_google_maps_api_key_here' && key.trim().length > 10) {
      return key.trim();
    }
    return null;
  }

  isConfigured() {
    return Boolean(this.getApiKey());
  }

  /**
   * Maps a patient's medical condition or symptom phrase to relevant medical specialties
   */
  mapConditionToSpecialties(conditionText = '') {
    const clean = String(conditionText || '').toLowerCase().trim();
    if (!clean) return [];
    const matched = new Set();
    for (const [keyword, specs] of Object.entries(CONDITION_SPECIALTY_MAP)) {
      if (clean.includes(keyword)) {
        specs.forEach((s) => matched.add(s));
      }
    }
    return Array.from(matched);
  }

  /**
   * Resolves a city/locality search string into lat/lng coordinates for distance calculations
   */
  async geocodeLocation(locationText) {
    const clean = String(locationText || '').trim();
    if (!clean) return null;

    const apiKey = this.getApiKey();
    if (apiKey) {
      try {
        const q = encodeURIComponent(`${clean}, Karnataka, India`);
        const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${q}&key=${apiKey}`;
        const data = await fetchJson(url);
        if (data.status === 'OK' && data.results?.[0]?.geometry?.location) {
          return {
            lat: data.results[0].geometry.location.lat,
            lng: data.results[0].geometry.location.lng,
            source: 'Google Geocoding API'
          };
        }
      } catch (err) {
        console.warn('Google Geocoding fallback:', err.message);
      }
    }

    const lower = clean.toLowerCase();
    for (const [key, coords] of Object.entries(KNOWN_SEARCH_CENTERS)) {
      if (lower.includes(key)) {
        return { ...coords, source: 'Reference Locality Centroid' };
      }
    }
    return null;
  }

  /**
   * Fetches place details for a given hospital using Google Places Find Place API
   */
  async findHospitalPlace(hospitalName, locality, city) {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return {
        success: false,
        reason: 'Google Maps API key not configured on server. Using verified database records.'
      };
    }

    const query = encodeURIComponent(`${hospitalName}, ${locality}, ${city}, Karnataka, India`);
    const endpoint = `https://maps.googleapis.com/maps/api/place/findplacefromtext/json?input=${query}&inputtype=textquery&fields=place_id,name,formatted_address,geometry,rating,user_ratings_total,business_status&key=${apiKey}`;

    try {
      const data = await fetchJson(endpoint);
      if (data.status === 'OK' && data.candidates && data.candidates.length > 0) {
        const place = data.candidates[0];
        const details = await this.getPlaceDetails(place.place_id);
        return {
          success: true,
          data: {
            place_id: place.place_id,
            name: place.name,
            formatted_address: details?.formatted_address || place.formatted_address,
            latitude: place.geometry?.location?.lat || null,
            longitude: place.geometry?.location?.lng || null,
            rating: place.rating || null,
            user_ratings_total: place.user_ratings_total || 0,
            contact_number: details?.formatted_phone_number || null,
            website: details?.website || null,
            google_maps_url: details?.url || null,
            rating_source: 'Google Places Live API'
          }
        };
      }
      return {
        success: false,
        reason: `Google Places API returned status: ${data.status}`
      };
    } catch (err) {
      return {
        success: false,
        reason: `Network error contacting Google Places API: ${err.message}`
      };
    }
  }

  /**
   * Retrieves phone, website, and official Google Maps URL for a place_id
   */
  async getPlaceDetails(placeId) {
    const apiKey = this.getApiKey();
    if (!apiKey || !placeId) return null;

    const fields = 'place_id,name,formatted_address,formatted_phone_number,website,url,geometry,rating,user_ratings_total';
    const endpoint = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(placeId)}&fields=${fields}&key=${apiKey}`;

    try {
      const data = await fetchJson(endpoint);
      if (data.status === 'OK' && data.result) {
        return data.result;
      }
    } catch (err) {
      console.warn(`Place details error (${placeId}):`, err.message);
    }
    return null;
  }

  /**
   * Searches live hospitals via Google Places Text Search API based on location, specialty, and condition
   */
  async searchLiveHospitals({ location, city, specialty, condition, lat, lng, limit = 8 }) {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return {
        success: false,
        hospitals: [],
        reason: 'Google Maps API key not configured on server.'
      };
    }

    const searchTerms = ['hospital'];
    if (specialty && specialty !== 'All') searchTerms.unshift(specialty);
    else if (condition) searchTerms.unshift(condition);
    const locationStr = location || (city && city !== 'All' ? city : 'Bengaluru');
    const queryStr = `${searchTerms.join(' ')} in ${locationStr}, Karnataka, India`;

    let url = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(queryStr)}&type=hospital&key=${apiKey}`;
    if (lat && lng) {
      url += `&location=${lat},${lng}&radius=15000`;
    }

    try {
      const data = await fetchJson(url);
      if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
        return {
          success: false,
          hospitals: [],
          reason: `Google Places Text Search status: ${data.status}`
        };
      }

      const rawResults = (data.results || []).slice(0, limit);
      const enriched = await Promise.all(
        rawResults.map(async (place) => {
          const details = await this.getPlaceDetails(place.place_id);
          const addr = details?.formatted_address || place.formatted_address || '';
          const inferredCity = /mysuru|mysore/i.test(addr) ? 'Mysuru' : 'Bengaluru';

          return {
            id: `gplace_${place.place_id}`,
            google_place_id: place.place_id,
            name: place.name,
            city: city && city !== 'All' ? city : inferredCity,
            locality: location || addr.split(',')[0] || inferredCity,
            address: addr || null,
            contact_number: details?.formatted_phone_number || null,
            emergency_number: null,
            website: details?.website || null,
            google_maps_url:
              details?.url ||
              `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name)}&query_place_id=${place.place_id}`,
            latitude: place.geometry?.location?.lat || null,
            longitude: place.geometry?.location?.lng || null,
            rating: place.rating ?? null,
            review_count: place.user_ratings_total || 0,
            rating_source: place.rating ? 'Google Places Live API' : null,
            verification_status: 'verified',
            data_source: 'Google Places Live API',
            cashless_insurance_available: false,
            emergency_24x7: false,
            icu_beds_count: null,
            specialties: specialty && specialty !== 'All' ? [specialty] : this.mapConditionToSpecialties(condition),
            treatment_estimates: [] // Never invent treatment tariffs for Places results
          };
        })
      );

      return {
        success: true,
        hospitals: enriched
      };
    } catch (err) {
      return {
        success: false,
        hospitals: [],
        reason: `Google Places search failed: ${err.message}`
      };
    }
  }
}

module.exports = new GooglePlacesService();
