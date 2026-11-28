/**
 * MediWise Healthcare Platform
 * Google Places API Integration Service
 * Module: Phase 4
 *
 * Adheres to Google Maps Platform Terms of Service:
 * - Keeps API key secure on server-side only.
 * - Respects caching limitations.
 * - Does not scrape Google Maps.
 * - Handles missing/unconfigured API keys gracefully.
 */

const https = require('https');

class GooglePlacesService {
  constructor() {
    this.apiKey = process.env.GOOGLE_MAPS_API_KEY;
  }

  /**
   * Checks if Google Maps API key is configured
   */
  isConfigured() {
    return Boolean(this.apiKey && this.apiKey !== 'your_google_maps_api_key_here');
  }

  /**
   * Fetches place details for a given hospital using Google Places Text Search
   * @param {string} hospitalName - Name of hospital
   * @param {string} locality - Locality (e.g. Basavanagudi)
   * @param {string} city - City (Bengaluru or Mysuru)
   * @returns {Promise<{ success: boolean, data?: object, reason?: string }>}
   */
  async findHospitalPlace(hospitalName, locality, city) {
    if (!this.isConfigured()) {
      return {
        success: false,
        reason: 'Google Maps API key not configured in backend/.env. Using verified database records.'
      };
    }

    const query = encodeURIComponent(`${hospitalName}, ${locality}, ${city}, Karnataka, India`);
    const endpoint = `https://maps.googleapis.com/maps/api/place/findplacefromtext/json?input=${query}&inputtype=textquery&fields=place_id,name,formatted_address,geometry,rating,user_ratings_total,business_status&key=${this.apiKey}`;

    return new Promise((resolve) => {
      https.get(endpoint, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          try {
            const data = JSON.parse(body);
            if (data.status === 'OK' && data.candidates && data.candidates.length > 0) {
              const place = data.candidates[0];
              resolve({
                success: true,
                data: {
                  place_id: place.place_id,
                  name: place.name,
                  formatted_address: place.formatted_address,
                  latitude: place.geometry?.location?.lat || null,
                  longitude: place.geometry?.location?.lng || null,
                  rating: place.rating || null,
                  user_ratings_total: place.user_ratings_total || 0,
                  rating_source: 'Google Places Live API'
                }
              });
            } else {
              resolve({
                success: false,
                reason: `Google Places API returned status: ${data.status}`
              });
            }
          } catch (e) {
            resolve({
              success: false,
              reason: 'Failed to parse Google Places API response'
            });
          }
        });
      }).on('error', (err) => {
        resolve({
          success: false,
          reason: `Network error contacting Google Places API: ${err.message}`
        });
      });
    });
  }
}

module.exports = new GooglePlacesService();
