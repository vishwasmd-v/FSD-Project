"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Hospital, TreatmentCost } from "@/types";
import HospitalCard from "@/components/HospitalCard";
import HospitalMap from "@/components/HospitalMap";
import CostEstimatorModal from "@/components/CostEstimatorModal";
import HospitalComparisonModal from "@/components/HospitalComparisonModal";
import { hospitalsApi } from "@/lib/api";
import {
  Building2,
  Search,
  AlertCircle,
  RefreshCw,
  MapPin,
  LocateFixed,
  Stethoscope,
  IndianRupee,
  Map,
} from "lucide-react";

function mapBackendHospital(h: any): Hospital {
  const estimates = Array.isArray(h.treatment_estimates) ? h.treatment_estimates : [];
  const verifiedEstimate = estimates.find((t: any) => t.min_cost !== null && t.min_cost !== undefined);
  const hasExplicitPriceCategory = h.priceCategory !== undefined;
  const consultationFee =
    h.minCost !== undefined && h.minCost !== null
      ? parseFloat(h.minCost)
      : hasExplicitPriceCategory
      ? null
      : verifiedEstimate
      ? parseFloat(verifiedEstimate.min_cost)
      : h.consultation_fee
      ? parseFloat(h.consultation_fee)
      : null;

  let budgetTier: Hospital["budgetTier"] = "Unverified";
  if (consultationFee !== null) {
    if (consultationFee <= 600) budgetTier = "Budget-Friendly";
    else if (consultationFee <= 1000) budgetTier = "Moderate";
    else budgetTier = "Premium";
  }

  const treatmentCosts: Record<string, TreatmentCost> = {};
  for (const t of estimates) {
    if (t.min_cost !== null && t.max_cost !== null) {
      const minC = parseFloat(t.min_cost);
      const maxC = parseFloat(t.max_cost);
      treatmentCosts[t.treatment_name] = {
        procedureName: t.treatment_name,
        minCost: minC,
        maxCost: maxC,
        averageCost: Math.round((minC + maxC) / 2),
        consultationFee: consultationFee || 0,
        diagnosticCostEst: 0,
        roomRentPerDay: 0,
      };
    }
  }

  const defaultImages = [
    "https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=1200&q=80",
  ];
  const numericId = Math.abs(parseInt(String(h.id).replace(/\D/g, ""), 10) || 1);
  const imageIdx = numericId % defaultImages.length;

  return {
    id: String(h.id),
    name: h.name,
    tagline: h.tagline || null,
    city: h.city || "Bengaluru",
    locality: h.locality || "",
    address: h.address || null,
    distanceKm: h.distanceKm !== undefined && h.distanceKm !== null ? Number(h.distanceKm) : h.distance_km ? parseFloat(h.distance_km) : null,
    rating: h.rating !== undefined && h.rating !== null ? parseFloat(h.rating) : null,
    reviewCount: h.review_count || null,
    budgetTier,
    consultationFee,
    emergency24x7: Boolean(h.emergency_24x7),
    cashlessInsurance: Boolean(h.cashless_insurance_available),
    icuBedsAvailable: h.icu_beds_count ?? null,
    generalBedsAvailable: h.general_beds_count ?? null,
    specialties: Array.isArray(h.specialties) ? h.specialties : [],
    relevantSpecialties: Array.isArray(h.relevantSpecialties) ? h.relevantSpecialties : [],
    facilities: Array.isArray(h.facilities) ? h.facilities : [],
    consultationOptions: Array.isArray(h.consultationOptions) ? h.consultationOptions : [],
    treatmentCosts,
    reviews: [],
    phone: h.contact_number || null,
    emergencyPhone: h.emergency_number || null,
    website: h.website || null,
    googlePlaceId: h.google_place_id || null,
    latitude: h.latitude !== undefined && h.latitude !== null ? parseFloat(h.latitude) : null,
    longitude: h.longitude !== undefined && h.longitude !== null ? parseFloat(h.longitude) : null,
    directionsUrl: h.directionsUrl || h.google_maps_url || null,
    ratingSource: h.rating_source || null,
    priceCategory: h.priceCategory || undefined,
    matchedTreatment: h.matchedTreatment || null,
    displayPrice: h.displayPrice || null,
    recommendationRationale: h.recommendationRationale || null,
    image: h.image_url || defaultImages[imageIdx],
    accreditations: h.accreditations ? String(h.accreditations).split(",").map((s: string) => s.trim()).filter(Boolean) : [],
    verificationStatus: h.verification_status || "pending",
    dataSource: h.data_source || "owner_reference",
  };
}

export default function HospitalsPage() {
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [allSpecialties, setAllSpecialties] = useState<string[]>([]);

  // Search & Match Filters
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [locationQuery, setLocationQuery] = useState<string>("");
  const [conditionQuery, setConditionQuery] = useState<string>("");
  const [selectedCity, setSelectedCity] = useState<string>("All");
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>("All");
  const [maxBudget, setMaxBudget] = useState<string>("");
  const [emergencyOnly, setEmergencyOnly] = useState<boolean>(false);
  const [cashlessOnly, setCashlessOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<"match" | "name" | "rating" | "cost">("match");

  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [searchCenter, setSearchCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [mappedSpecialties, setMappedSpecialties] = useState<string[]>([]);
  const [showMap, setShowMap] = useState<boolean>(true);
  const [selectedHospitalId, setSelectedHospitalId] = useState<string | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Comparison & Pricing Modals state
  const [comparedHospitalIds, setComparedHospitalIds] = useState<string[]>([]);
  const [isComparisonOpen, setIsComparisonOpen] = useState<boolean>(false);
  const [estimatingHospital, setEstimatingHospital] = useState<Hospital | null>(null);

  const runHospitalSearch = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await hospitalsApi.searchHospitals({
        city: selectedCity !== "All" ? selectedCity : undefined,
        location: locationQuery.trim() || undefined,
        specialty: selectedSpecialty !== "All" ? selectedSpecialty : undefined,
        condition: conditionQuery.trim() || undefined,
        search: searchQuery.trim() || undefined,
        maxBudget: maxBudget ? Number(maxBudget) : undefined,
        userLatitude: userCoords?.lat ?? null,
        userLongitude: userCoords?.lng ?? null,
        includeGooglePlaces: true,
      });

      if (res.success && Array.isArray(res.data)) {
        setHospitals(res.data.map(mapBackendHospital));
        setSearchCenter(res.searchCenter || userCoords || null);
        setMappedSpecialties(Array.isArray(res.mappedSpecialties) ? res.mappedSpecialties : []);
      } else {
        throw new Error(res.message || "Unexpected response from hospital directory service.");
      }
    } catch (err: any) {
      setLoadError(err?.message || "Unable to connect to the MediWise hospital database.");
      setHospitals([]);
    } finally {
      setLoading(false);
    }
  }, [selectedCity, locationQuery, selectedSpecialty, conditionQuery, searchQuery, maxBudget, userCoords]);

  useEffect(() => {
    hospitalsApi
      .getSpecialties()
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) {
          setAllSpecialties(res.data);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      runHospitalSearch();
    }, 180);
    return () => clearTimeout(timer);
  }, [runHospitalSearch]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        alert("Unable to read your browser location. You can still type your city or locality.");
      }
    );
  };

  const filteredHospitals = hospitals.filter((h) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      h.name.toLowerCase().includes(q) ||
      h.locality.toLowerCase().includes(q) ||
      (h.address && h.address.toLowerCase().includes(q)) ||
      h.specialties.some((s) => s.toLowerCase().includes(q)) ||
      (h.consultationOptions &&
        h.consultationOptions.some(
          (c) =>
            c.treatmentName.toLowerCase().includes(q) ||
            c.department.toLowerCase().includes(q) ||
            (c.doctorName && c.doctorName.toLowerCase().includes(q))
        )) ||
      (mappedSpecialties.length > 0 && h.specialties.length > 0);

    const matchesEmergency = !emergencyOnly || h.emergency24x7;
    const matchesCashless = !cashlessOnly || h.cashlessInsurance;

    return matchesSearch && matchesEmergency && matchesCashless;
  });

  if (sortBy !== "match") {
    filteredHospitals.sort((a, b) => {
      if (sortBy === "rating") return (b.rating || 0) - (a.rating || 0);
      if (sortBy === "cost") return (a.consultationFee ?? 999999) - (b.consultationFee ?? 999999);
      return a.name.localeCompare(b.name);
    });
  }

  const toggleCompare = (hospitalId: string) => {
    if (comparedHospitalIds.includes(hospitalId)) {
      setComparedHospitalIds(comparedHospitalIds.filter((id) => id !== hospitalId));
    } else {
      if (comparedHospitalIds.length >= 3) {
        alert("You can compare up to 3 hospitals at a time.");
        return;
      }
      setComparedHospitalIds([...comparedHospitalIds, hospitalId]);
    }
  };

  const comparedHospitalsList = hospitals.filter((h) =>
    comparedHospitalIds.includes(h.id)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
            Hospital Finder &amp; Verified Cost Guide
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Search by location, specialty, medical condition, and treatment budget with live map directions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowMap(!showMap)}
            className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
              showMap
                ? "bg-teal-50 text-teal-800 border-teal-200"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Map className="w-3.5 h-3.5" />
            <span>{showMap ? "Hide Map" : "Show Map"}</span>
          </button>

          <span className="text-xs text-slate-500 font-medium">
            {loading ? "Searching hospitals..." : (
              <><strong className="text-slate-900">{filteredHospitals.length}</strong> hospitals found</>
            )}
          </span>
        </div>
      </div>

      {loadError && (
        <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start space-x-3">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold">Hospital Database Unavailable</h3>
              <p className="text-xs text-rose-700 mt-0.5">{loadError}</p>
            </div>
          </div>
          <button
            onClick={runHospitalSearch}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Search & Filter Panel */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Hospital Name Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Hospital, doctor, or disease..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 text-xs font-medium focus:ring-2 focus:ring-teal-500 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Location Input + GPS Button */}
          <div className="relative flex items-center">
            <MapPin className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={locationQuery}
              onChange={(e) => setLocationQuery(e.target.value)}
              placeholder="Area or locality (e.g. Basavanagudi)..."
              className="w-full pl-9 pr-9 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 text-xs font-medium focus:ring-2 focus:ring-teal-500 focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={handleUseMyLocation}
              title="Use my current GPS location"
              className={`absolute right-2 p-1 rounded-lg transition-colors ${
                userCoords ? "text-teal-600 bg-teal-50" : "text-slate-400 hover:text-teal-600"
              }`}
            >
              <LocateFixed className="w-4 h-4" />
            </button>
          </div>

          {/* Medical Condition Input */}
          <div className="relative">
            <Stethoscope className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={conditionQuery}
              onChange={(e) => setConditionQuery(e.target.value)}
              placeholder="Medical condition (e.g. chest pain, diabetes)..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 text-xs font-medium focus:ring-2 focus:ring-teal-500 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Treatment Budget Filter */}
          <div className="relative">
            <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <select
              aria-label="Treatment Budget Filter"
              value={maxBudget}
              onChange={(e) => setMaxBudget(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-800 text-xs font-semibold focus:ring-2 focus:ring-teal-500 focus:bg-white focus:outline-none"
            >
              <option value="">Any Treatment Budget</option>
              <option value="300">Within ₹300</option>
              <option value="500">Within ₹500</option>
              <option value="750">Within ₹750</option>
              <option value="1000">Within ₹1,000</option>
              <option value="2500">Within ₹2,500</option>
              <option value="10000">Within ₹10,000</option>
              <option value="50000">Within ₹50,000</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by City"
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-semibold focus:ring-2 focus:ring-teal-500 focus:outline-none"
            >
              <option value="All">All Cities</option>
              <option value="Bengaluru">Bengaluru</option>
              <option value="Mysuru">Mysuru</option>
            </select>

            <select
              aria-label="Filter by Specialty"
              value={selectedSpecialty}
              onChange={(e) => setSelectedSpecialty(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-semibold focus:ring-2 focus:ring-teal-500 focus:outline-none max-w-[200px]"
            >
              <option value="All">All Specialties</option>
              {allSpecialties.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort Hospitals"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-semibold focus:ring-2 focus:ring-teal-500 focus:outline-none"
            >
              <option value="match">Sort: Best Match</option>
              <option value="name">Sort: Name (A-Z)</option>
              <option value="rating">Sort: Highest Rated</option>
              <option value="cost">Sort: Lowest Verified Fee</option>
            </select>

            <button
              type="button"
              onClick={() => setEmergencyOnly(!emergencyOnly)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                emergencyOnly
                  ? "bg-rose-50 text-rose-700 border-rose-300"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              24/7 ER
            </button>

            <button
              type="button"
              onClick={() => setCashlessOnly(!cashlessOnly)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                cashlessOnly
                  ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              Cashless TPA
            </button>
          </div>

          {mappedSpecialties.length > 0 && (
            <span className="text-[11px] font-semibold text-teal-800 bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-200">
              Matched departments: {mappedSpecialties.join(", ")}
            </span>
          )}
        </div>
      </div>

      {/* Interactive Google Map & Directions */}
      {showMap && !loading && (
        <HospitalMap
          hospitals={filteredHospitals}
          searchCenter={searchCenter}
          selectedHospitalId={selectedHospitalId}
          onSelectHospital={(h) => setSelectedHospitalId(h.id)}
        />
      )}

      {/* Hospital Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-80 bg-white rounded-2xl border border-slate-200 animate-pulse p-5" />
          ))}
        </div>
      ) : filteredHospitals.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredHospitals.map((hospital) => (
            <HospitalCard
              key={hospital.id}
              hospital={hospital}
              onEstimateCost={(h) => setEstimatingHospital(h)}
              onToggleCompare={toggleCompare}
              isCompared={comparedHospitalIds.includes(hospital.id)}
              onSelectOnMap={(h) => setSelectedHospitalId(h.id)}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-14 bg-white rounded-2xl border border-dashed border-slate-300 p-8 space-y-3">
          <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">No Hospitals Match Your Filters</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Try clearing your condition, locality, or budget filter to view all verified database hospitals.
          </p>
          <button
            onClick={() => {
              setSearchQuery("");
              setLocationQuery("");
              setConditionQuery("");
              setSelectedCity("All");
              setSelectedSpecialty("All");
              setMaxBudget("");
              setEmergencyOnly(false);
              setCashlessOnly(false);
            }}
            className="px-4 py-2 bg-teal-600 text-white rounded-xl text-xs font-bold shadow-xs"
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* Floating Compare Bar */}
      {comparedHospitalIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-6 py-3.5 rounded-full shadow-2xl flex items-center space-x-4 border border-slate-700 animate-in slide-in-from-bottom-6">
          <span className="text-xs font-bold text-teal-400">
            {comparedHospitalIds.length} of 3 Selected
          </span>
          <button
            onClick={() => setIsComparisonOpen(true)}
            className="px-4 py-1.5 bg-teal-500 hover:bg-teal-400 text-slate-900 rounded-full font-bold text-xs shadow-xs transition-colors"
          >
            Compare Now
          </button>
          <button
            onClick={() => setComparedHospitalIds([])}
            className="text-slate-400 hover:text-white text-xs underline"
          >
            Clear
          </button>
        </div>
      )}

      {/* Cost Estimator Modal */}
      {estimatingHospital && (
        <CostEstimatorModal
          hospital={estimatingHospital}
          onClose={() => setEstimatingHospital(null)}
        />
      )}

      {/* Hospital Comparison Modal */}
      {isComparisonOpen && (
        <HospitalComparisonModal
          hospitals={comparedHospitalsList}
          onClose={() => setIsComparisonOpen(false)}
          onSelectHospital={(h) => {
            setIsComparisonOpen(false);
            setEstimatingHospital(h);
          }}
          onRemoveHospital={(id) => {
            const next = comparedHospitalIds.filter((x) => x !== id);
            setComparedHospitalIds(next);
            if (next.length === 0) setIsComparisonOpen(false);
          }}
        />
      )}
    </div>
  );
}
