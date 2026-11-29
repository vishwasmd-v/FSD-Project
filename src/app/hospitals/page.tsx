"use client";

import React, { useState, useEffect } from "react";
import { Hospital, FamilyMember, TreatmentCost } from "@/types";
import HospitalCard from "@/components/HospitalCard";
import CostEstimatorModal from "@/components/CostEstimatorModal";
import HospitalComparisonModal from "@/components/HospitalComparisonModal";
import AppointmentModal from "@/components/AppointmentModal";
import { appointmentsApi, familyApi, getStoredToken, hospitalsApi } from "@/lib/api";
import {
  Building2,
  Search,
  ArrowUpDown,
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
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCity, setSelectedCity] = useState<string>("All");
  const [selectedBudgetTier, setSelectedBudgetTier] = useState<string>("All");
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>("All");
  const [emergencyOnly, setEmergencyOnly] = useState<boolean>(false);
  const [cashlessOnly, setCashlessOnly] = useState<boolean>(false);
  const [maxBudget, setMaxBudget] = useState<number>(2500);
  const [sortBy, setSortBy] = useState<"name" | "rating" | "cost">("name");
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [bookingFeedback, setBookingFeedback] = useState<string | null>(null);

  // Comparison state
  const [comparedHospitalIds, setComparedHospitalIds] = useState<string[]>([]);
  const [isComparisonOpen, setIsComparisonOpen] = useState<boolean>(false);

  // Modals state
  const [estimatingHospital, setEstimatingHospital] = useState<Hospital | null>(null);
  const [bookingHospital, setBookingHospital] = useState<Hospital | null>(null);
  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState<boolean>(false);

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
    if (getStoredToken()) {
      familyApi
        .getFamilyMembers()
        .then((res) => {
          if (res?.success && Array.isArray(res.data)) {
            setFamilyMembers(res.data);
          }
        })
        .catch(() => {});
    }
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

    const matchesBudget =
      selectedBudgetTier === "All" || h.budgetTier === selectedBudgetTier;

    const matchesSpecialty =
      selectedSpecialty === "All" || h.specialties.includes(selectedSpecialty);

    const matchesEmergency = !emergencyOnly || h.emergency24x7;
    const matchesCashless = !cashlessOnly || h.cashlessInsurance;

    // Only apply numeric fee ceiling if hospital has a verified fee OR user specifically lowered maxBudget below default
    const matchesFee =
      h.consultationFee === null
        ? maxBudget === 2500
        : h.consultationFee <= maxBudget;

    return (
      matchesCity &&
      matchesSearch &&
      matchesBudget &&
      matchesSpecialty &&
      matchesEmergency &&
      matchesCashless &&
      matchesFee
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

  const handleBookFromHospital = async (data: any) => {
    if (!getStoredToken()) {
      alert("Please sign in to your MediWise account before booking an appointment.");
      window.location.href = "/login";
      return;
    }

    try {
      const res = await appointmentsApi.createAppointment({
        member_id: Number(data.memberId) || undefined,
        hospital_id: Number(bookingHospital?.id || data.hospitalId),
        doctor_name: data.doctorName,
        specialty: data.specialty,
        appointment_date: data.appointmentDate,
        time_slot: data.timeSlot,
        reason_for_visit: data.reasonForVisit,
        reminder_enabled: true,
        reminder_frequency: data.reminderFrequency,
        caregiver_assisted: data.caregiverAssisted,
      });

      if (res.success) {
        setBookingFeedback(
          `Appointment saved to MySQL for ${data.memberName} at ${bookingHospital?.name || data.hospitalName} on ${data.appointmentDate}.`
        );
      }
    } catch (err: any) {
      alert(err?.message || "Failed to save appointment. Please ensure you have added a family profile in Family Care.");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Page Header */}
      <div className="bg-gradient-to-r from-teal-900 to-slate-900 rounded-3xl p-8 sm:p-10 text-white relative overflow-hidden shadow-xl">
        <div className="max-w-3xl space-y-3 relative z-10">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-bold border border-teal-500/30">
            <Building2 className="w-3.5 h-3.5" />
            <span>Module 1: Hospital Recommendation & Cost Verification</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            Find Hospitals in Bengaluru &amp; Mysuru
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Browse real hospital records stored in MySQL. Unverified prices, beds, and ratings are transparently labeled instead of fabricated.
          </p>
        </div>
      </div>

      {bookingFeedback && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center justify-between">
          <span>{bookingFeedback}</span>
          <button onClick={() => setBookingFeedback(null)} className="underline text-emerald-700">
            Dismiss
          </button>
        </div>
      )}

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

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 space-y-6">
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by hospital name, locality, or specialty..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 text-sm focus:ring-2 focus:ring-teal-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center space-x-1.5 p-1 bg-slate-100 rounded-2xl w-full md:w-auto overflow-x-auto">
            {["All", "Budget-Friendly", "Moderate", "Premium"].map((tier) => (
              <button
                key={tier}
                onClick={() => setSelectedBudgetTier(tier)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                  selectedBudgetTier === tier
                    ? "bg-white text-teal-800 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tier === "All" ? "All Budgets" : tier}
              </button>
            ))}
          </div>

          <div className="flex items-center space-x-2 w-full md:w-auto justify-end">
            <ArrowUpDown className="w-4 h-4 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold focus:ring-2 focus:ring-teal-500"
            >
              <option value="name">Sort Alphabetically (A-Z)</option>
              <option value="rating">Highest Google Rating</option>
              <option value="cost">Lowest Consultation Fee</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-4 border-t border-slate-100 items-center text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Target City</label>
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-slate-800 text-xs font-semibold"
            >
              <option value="All">All Cities (Bengaluru &amp; Mysuru)</option>
              <option value="Bengaluru">Bengaluru</option>
              <option value="Mysuru">Mysuru</option>
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Medical Department</label>
            <select
              value={selectedSpecialty}
              onChange={(e) => setSelectedSpecialty(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-slate-800 text-xs font-medium"
            >
              <option value="All">All Medical Specialties</option>
              {allSpecialties.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700 mb-1">
              <span>Max Verified Fee:</span>
              <span className="text-teal-700 font-extrabold">
                {maxBudget === 2500 ? "Any" : `₹${maxBudget}`}
              </span>
            </div>
            <input
              type="range"
              min="200"
              max="2500"
              step="100"
              value={maxBudget}
              onChange={(e) => setMaxBudget(Number(e.target.value))}
              className="w-full accent-teal-600 cursor-pointer"
            />
          </div>

          <div className="flex items-center space-x-2 pt-4">
            <input
              type="checkbox"
              id="emergency-toggle"
              checked={emergencyOnly}
              onChange={(e) => setEmergencyOnly(e.target.checked)}
              className="w-4 h-4 text-teal-600 rounded-sm border-slate-300 accent-teal-600"
            />
            <label htmlFor="emergency-toggle" className="font-semibold text-slate-700 cursor-pointer">
              24/7 Emergency Verified
            </label>
          </div>

          <div className="flex items-center space-x-2 pt-4">
            <input
              type="checkbox"
              id="cashless-toggle"
              checked={cashlessOnly}
              onChange={(e) => setCashlessOnly(e.target.checked)}
              className="w-4 h-4 text-teal-600 rounded-sm border-slate-300 accent-teal-600"
            />
            <label htmlFor="cashless-toggle" className="font-semibold text-slate-700 cursor-pointer">
              Cashless Insurance (TPA)
            </label>
          </div>
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-1">
        <span>
          {loading ? "Loading real hospital records from MySQL..." : (
            <>Showing <strong className="text-slate-900">{filteredHospitals.length}</strong> database hospital record(s)</>
          )}
        </span>
        {comparedHospitalIds.length > 0 && (
          <span className="text-teal-700 font-bold">
            {comparedHospitalIds.length} hospital(s) selected for comparison
          </span>
        )}
      </div>

      {/* Hospital Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-96 bg-white rounded-2xl border border-slate-200 animate-pulse p-5" />
          ))}
        </div>
      ) : filteredHospitals.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredHospitals.map((hospital) => (
            <HospitalCard
              key={hospital.id}
              hospital={hospital}
              onEstimateCost={(h) => setEstimatingHospital(h)}
              onBookAppointment={(h) => {
                if (!getStoredToken()) {
                  alert("Please sign in to schedule an appointment.");
                  window.location.href = "/login";
                  return;
                }
                setBookingHospital(h);
                setIsAppointmentModalOpen(true);
              }}
              onToggleCompare={toggleCompare}
              isCompared={comparedHospitalIds.includes(hospital.id)}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-16 bg-white rounded-3xl border border-dashed border-slate-300 p-8 space-y-4">
          <Building2 className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-lg font-bold text-slate-800">No Hospitals Match Your Current Criteria</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Try clearing the budget ceiling or department filter. Note that initial records have unverified pricing until hospital schedules are confirmed.
          </p>
          <button
            onClick={() => {
              setSearchQuery("");
              setSelectedCity("All");
              setSelectedBudgetTier("All");
              setSelectedSpecialty("All");
              setMaxBudget(2500);
              setEmergencyOnly(false);
              setCashlessOnly(false);
            }}
            className="px-4 py-2 bg-teal-600 text-white rounded-xl text-xs font-bold shadow-xs"
          >
            Reset All Filters
          </button>
        </div>
      )}

      {/* Floating Compare Bar */}
      {comparedHospitalIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-6 py-3.5 rounded-full shadow-2xl flex items-center space-x-4 border border-slate-700 animate-in slide-in-from-bottom-6">
          <span className="text-xs font-bold text-teal-400">
            {comparedHospitalIds.length} of 3 Hospitals Selected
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
          onBookAppointment={(h) => {
            setEstimatingHospital(null);
            if (!getStoredToken()) {
              alert("Please sign in to schedule an appointment.");
              window.location.href = "/login";
              return;
            }
            setBookingHospital(h);
            setIsAppointmentModalOpen(true);
          }}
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

      {/* Appointment Modal */}
      {isAppointmentModalOpen && (
        <AppointmentModal
          isOpen={isAppointmentModalOpen}
          onClose={() => setIsAppointmentModalOpen(false)}
          familyMembers={familyMembers}
          initialHospital={bookingHospital}
          onSaveAppointment={handleBookFromHospital}
        />
      )}
    </div>
  );
}
