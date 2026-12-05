"use client";

import React, { useState, useEffect } from "react";
import { Hospital, TreatmentCost } from "@/types";
import HospitalCard from "@/components/HospitalCard";
import CostEstimatorModal from "@/components/CostEstimatorModal";
import HospitalComparisonModal from "@/components/HospitalComparisonModal";
import { hospitalsApi } from "@/lib/api";
import {
  Building2,
  Search,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

function mapBackendHospital(h: any): Hospital {
  const estimates = Array.isArray(h.treatment_estimates) ? h.treatment_estimates : [];
  const verifiedEstimate = estimates.find((t: any) => t.min_cost !== null && t.min_cost !== undefined);
  const consultationFee = verifiedEstimate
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
  const imageIdx = Math.abs(Number(h.id) || 1) % defaultImages.length;

  return {
    id: String(h.id),
    name: h.name,
    tagline: h.tagline || null,
    city: h.city,
    locality: h.locality,
    address: h.address || null,
    distanceKm: h.distance_km ? parseFloat(h.distance_km) : null,
    rating: h.rating ? parseFloat(h.rating) : null,
    reviewCount: h.review_count || null,
    budgetTier,
    consultationFee,
    emergency24x7: Boolean(h.emergency_24x7),
    cashlessInsurance: Boolean(h.cashless_insurance_available),
    icuBedsAvailable: h.icu_beds_count ?? null,
    generalBedsAvailable: h.general_beds_count ?? null,
    specialties: Array.isArray(h.specialties) ? h.specialties : [],
    facilities: [],
    treatmentCosts,
    reviews: [],
    phone: h.contact_number || null,
    emergencyPhone: h.emergency_number || null,
    image: h.image_url || defaultImages[imageIdx],
    accreditations: h.accreditations ? String(h.accreditations).split(",").map((s: string) => s.trim()).filter(Boolean) : [],
    verificationStatus: h.verification_status || "pending",
    dataSource: h.data_source || "owner_reference",
  };
}

export default function HospitalsPage() {
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCity, setSelectedCity] = useState<string>("All");
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>("All");
  const [emergencyOnly, setEmergencyOnly] = useState<boolean>(false);
  const [cashlessOnly, setCashlessOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<"name" | "rating" | "cost">("name");
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Comparison & Pricing Modals state
  const [comparedHospitalIds, setComparedHospitalIds] = useState<string[]>([]);
  const [isComparisonOpen, setIsComparisonOpen] = useState<boolean>(false);
  const [estimatingHospital, setEstimatingHospital] = useState<Hospital | null>(null);

  const loadLiveHospitals = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await hospitalsApi.getHospitals();
      if (res.success && Array.isArray(res.data)) {
        setHospitals(res.data.map(mapBackendHospital));
      } else {
        throw new Error(res.message || "Unexpected response from hospital directory service.");
      }
    } catch (err: any) {
      setLoadError(
        err?.message || "Unable to connect to the MediWise backend hospital database."
      );
      setHospitals([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLiveHospitals();
  }, []);

  const allSpecialties = Array.from(
    new Set(hospitals.flatMap((h) => h.specialties))
  ).sort();

  const filteredHospitals = hospitals.filter((h) => {
    const matchesCity =
      selectedCity === "All" || h.city.toLowerCase() === selectedCity.toLowerCase();

    const matchesSearch =
      !searchQuery.trim() ||
      h.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      h.locality.toLowerCase().includes(searchQuery.toLowerCase()) ||
      h.specialties.some((s) => s.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesSpecialty =
      selectedSpecialty === "All" || h.specialties.includes(selectedSpecialty);

    const matchesEmergency = !emergencyOnly || h.emergency24x7;
    const matchesCashless = !cashlessOnly || h.cashlessInsurance;

    return (
      matchesCity &&
      matchesSearch &&
      matchesSpecialty &&
      matchesEmergency &&
      matchesCashless
    );
  });

  filteredHospitals.sort((a, b) => {
    if (sortBy === "rating") return (b.rating || 0) - (a.rating || 0);
    if (sortBy === "cost") return (a.consultationFee ?? 999999) - (b.consultationFee ?? 999999);
    return a.name.localeCompare(b.name);
  });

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
      {/* Minimal Clean Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
            Hospital Finder &amp; Cost Guide
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Compare hospitals, specialties, and verified OPD pricing across Bengaluru &amp; Mysuru.
          </p>
        </div>

        <span className="text-xs text-slate-500 font-medium">
          {loading ? "Loading hospitals..." : (
            <><strong className="text-slate-900">{filteredHospitals.length}</strong> hospitals found</>
          )}
        </span>
      </div>

      {loadError && (
        <div className="p-6 rounded-3xl bg-rose-50 border border-rose-200 text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start space-x-3">
            <AlertCircle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold">Hospital Database Unavailable</h3>
              <p className="text-xs text-rose-700 mt-0.5">{loadError}</p>
            </div>
          </div>
          <button
            onClick={loadLiveHospitals}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry Connection</span>
          </button>
        </div>
      )}

      {/* Clean Single-Row Search & Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-3.5 flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search hospital, locality, or specialty..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 text-sm focus:ring-2 focus:ring-teal-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by City"
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-semibold focus:ring-2 focus:ring-teal-500 focus:outline-none"
          >
            <option value="All">All Cities</option>
            <option value="Bengaluru">Bengaluru</option>
            <option value="Mysuru">Mysuru</option>
          </select>

          <select
            aria-label="Filter by Department"
            value={selectedSpecialty}
            onChange={(e) => setSelectedSpecialty(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-semibold focus:ring-2 focus:ring-teal-500 focus:outline-none max-w-[190px]"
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
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-semibold focus:ring-2 focus:ring-teal-500 focus:outline-none"
          >
            <option value="name">Sort: Name (A-Z)</option>
            <option value="rating">Sort: Highest Rated</option>
            <option value="cost">Sort: Lowest OPD Fee</option>
          </select>

          <button
            type="button"
            onClick={() => setEmergencyOnly(!emergencyOnly)}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-colors ${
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
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-colors ${
              cashlessOnly
                ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            Cashless TPA
          </button>
        </div>
      </div>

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
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-14 bg-white rounded-2xl border border-dashed border-slate-300 p-8 space-y-3">
          <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">No Hospitals Match Your Filters</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Try clearing your search text or specialty filter to browse all available hospitals.
          </p>
          <button
            onClick={() => {
              setSearchQuery("");
              setSelectedCity("All");
              setSelectedSpecialty("All");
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
