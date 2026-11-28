"use client";

import React, { useState, useEffect } from "react";
import { Hospital, BudgetTier } from "@/types";
import { initialHospitals } from "@/data/hospitalsData";
import { initialFamilyMembers } from "@/data/familyData";
import HospitalCard from "@/components/HospitalCard";
import CostEstimatorModal from "@/components/CostEstimatorModal";
import HospitalComparisonModal from "@/components/HospitalComparisonModal";
import AppointmentModal from "@/components/AppointmentModal";
import { hospitalsApi } from "@/lib/api";
import { 
  Building2, 
  Search, 
  Filter, 
  Sparkles, 
  CheckCircle2, 
  SlidersHorizontal, 
  ArrowUpDown, 
  Bed, 
  ShieldCheck, 
  PhoneCall,
  X
} from "lucide-react";

function mapBackendHospital(h: any): Hospital {
  const minCostEstimate = (h.treatment_estimates || []).find((t: any) => t.min_cost !== null);
  const consultationFee = minCostEstimate ? parseFloat(minCostEstimate.min_cost) : (h.consultation_fee || 750);
  
  let budgetTier: BudgetTier = 'Moderate';
  if (consultationFee <= 600) budgetTier = 'Budget-Friendly';
  else if (consultationFee > 1000) budgetTier = 'Premium';

  const defaultImages = [
    'https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=1200&q=80'
  ];
  const imageIdx = Math.abs(Number(h.id) || 1) % defaultImages.length;

  return {
    id: String(h.id),
    name: h.name,
    tagline: h.tagline || 'Excellence in Multispeciality Clinical Care',
    city: h.city,
    locality: h.locality,
    address: h.address || `${h.locality}, ${h.city}, Karnataka`,
    distanceKm: h.distance_km || Math.round((2.5 + ((Number(h.id) * 1.3) % 12)) * 10) / 10,
    rating: h.rating ? parseFloat(h.rating) : 4.5,
    reviewCount: h.review_count || 120,
    budgetTier,
    consultationFee,
    emergency24x7: Boolean(h.emergency_24x7),
    cashlessInsurance: Boolean(h.cashless_insurance_available),
    icuBedsAvailable: h.icu_beds_count || 15,
    generalBedsAvailable: h.general_beds_count || 120,
    specialties: h.specialties && h.specialties.length > 0 ? h.specialties : ['General Medicine'],
    facilities: ['Emergency 24x7', 'ICU', 'Diagnostic Laboratory', 'Pharmacy'],
    treatmentCosts: {},
    reviews: [],
    phone: h.contact_number || '+91 80 2699 5555',
    emergencyPhone: h.emergency_number || '+91 80 2699 5000',
    image: h.image_url || defaultImages[imageIdx],
    accreditations: ['NABH', 'NABL']
  };
}

export default function HospitalsPage() {
  const [hospitals, setHospitals] = useState<Hospital[]>(initialHospitals);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCity, setSelectedCity] = useState<string>("All");
  const [selectedBudgetTier, setSelectedBudgetTier] = useState<string>("All");
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>("All");
  const [emergencyOnly, setEmergencyOnly] = useState<boolean>(false);
  const [cashlessOnly, setCashlessOnly] = useState<boolean>(false);
  const [maxBudget, setMaxBudget] = useState<number>(2000);
  const [sortBy, setSortBy] = useState<"rating" | "distance" | "cost">("rating");
  const [loading, setLoading] = useState<boolean>(true);

  // Comparison state
  const [comparedHospitalIds, setComparedHospitalIds] = useState<string[]>([]);
  const [isComparisonOpen, setIsComparisonOpen] = useState<boolean>(false);

  // Modals state
  const [estimatingHospital, setEstimatingHospital] = useState<Hospital | null>(null);
  const [bookingHospital, setBookingHospital] = useState<Hospital | null>(null);
  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState<boolean>(false);

  // Load live hospitals from Express backend on mount
  useEffect(() => {
    async function loadLiveHospitals() {
      try {
        const res = await hospitalsApi.getHospitals();
        if (res.success && res.data && res.data.length > 0) {
          const mapped = res.data.map(mapBackendHospital);
          setHospitals(mapped);
        }
      } catch (err) {
        console.warn("Could not load live hospitals from backend, using default reference data:", err);
      } finally {
        setLoading(false);
      }
    }
    loadLiveHospitals();
  }, []);

  // Collect unique specialties across hospitals
  const allSpecialties = Array.from(
    new Set(hospitals.flatMap((h) => h.specialties))
  );

  // Filtering logic
  const filteredHospitals = hospitals.filter((h) => {
    // City
    const matchesCity = selectedCity === "All" || h.city.toLowerCase() === selectedCity.toLowerCase();

    // Search query
    const matchesSearch =
      h.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      h.locality.toLowerCase().includes(searchQuery.toLowerCase()) ||
      h.specialties.some((s) => s.toLowerCase().includes(searchQuery.toLowerCase()));

    // Budget tier
    const matchesBudget =
      selectedBudgetTier === "All" || h.budgetTier === selectedBudgetTier;

    // Specialty
    const matchesSpecialty =
      selectedSpecialty === "All" || h.specialties.includes(selectedSpecialty);

    // Emergency & Cashless
    const matchesEmergency = !emergencyOnly || h.emergency24x7;
    const matchesCashless = !cashlessOnly || h.cashlessInsurance;

    // Consultation fee
    const matchesFee = h.consultationFee <= maxBudget;

    return matchesCity && matchesSearch && matchesBudget && matchesSpecialty && matchesEmergency && matchesCashless && matchesFee;
  });

  // Sorting logic
  filteredHospitals.sort((a, b) => {
    if (sortBy === "rating") return b.rating - a.rating;
    if (sortBy === "distance") return a.distanceKm - b.distanceKm;
    if (sortBy === "cost") return a.consultationFee - b.consultationFee;
    return 0;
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

  const comparedHospitalsList = initialHospitals.filter((h) =>
    comparedHospitalIds.includes(h.id)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Page Header */}
      <div className="bg-gradient-to-r from-teal-900 to-slate-900 rounded-3xl p-8 sm:p-10 text-white relative overflow-hidden shadow-xl">
        <div className="max-w-3xl space-y-3 relative z-10">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-bold border border-teal-500/30">
            <Building2 className="w-3.5 h-3.5" />
            <span>Module 1: Hospital Recommendation & Cost Estimation</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            Find Suitable Hospitals by Budget & Medical Needs
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Compare accredited hospitals based on Google patient reviews, specialized treatments, 
            available ICU beds, and transparent upfront treatment expense calculations.
          </p>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 space-y-6">
        
        {/* Top Search Input & Quick Tabs */}
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
          
          {/* Search box */}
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

          {/* Budget Tier Switcher */}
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

          {/* Sort Selector */}
          <div className="flex items-center space-x-2 w-full md:w-auto justify-end">
            <ArrowUpDown className="w-4 h-4 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold focus:ring-2 focus:ring-teal-500"
            >
              <option value="rating">Highest Google Rating</option>
              <option value="cost">Lowest Consultation Fee</option>
              <option value="distance">Nearest Distance</option>
            </select>
          </div>

        </div>

        {/* Secondary Filter Line: City, Specialty & Checkboxes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-4 border-t border-slate-100 items-center text-xs">
          
          {/* City Dropdown */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">Target City</label>
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-slate-800 text-xs font-semibold"
            >
              <option value="All">All Cities (Bengaluru & Mysuru)</option>
              <option value="Bengaluru">Bengaluru (11 Hospitals)</option>
              <option value="Mysuru">Mysuru (5 Hospitals)</option>
            </select>
          </div>

          {/* Specialty Dropdown */}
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

          {/* Max Consultation Fee Slider */}
          <div>
            <div className="flex justify-between font-bold text-slate-700 mb-1">
              <span>Max OPD Fee:</span>
              <span className="text-teal-700 font-extrabold">₹{maxBudget}</span>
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

          {/* Emergency 24/7 Checkbox */}
          <div className="flex items-center space-x-2 pt-4">
            <input
              type="checkbox"
              id="emergency-toggle"
              checked={emergencyOnly}
              onChange={(e) => setEmergencyOnly(e.target.checked)}
              className="w-4 h-4 text-teal-600 rounded-sm border-slate-300 accent-teal-600"
            />
            <label htmlFor="emergency-toggle" className="font-semibold text-slate-700 cursor-pointer">
              24/7 Emergency & ICU Available
            </label>
          </div>

          {/* Cashless TPA Checkbox */}
          <div className="flex items-center space-x-2 pt-4">
            <input
              type="checkbox"
              id="cashless-toggle"
              checked={cashlessOnly}
              onChange={(e) => setCashlessOnly(e.target.checked)}
              className="w-4 h-4 text-teal-600 rounded-sm border-slate-300 accent-teal-600"
            />
            <label htmlFor="cashless-toggle" className="font-semibold text-slate-700 cursor-pointer">
              Cashless Insurance (TPA) Tie-up
            </label>
          </div>

        </div>

      </div>

      {/* Results Count & Quick Stats */}
      <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-1">
        <span>
          Showing <strong className="text-slate-900">{filteredHospitals.length}</strong> matching hospitals
        </span>
        {comparedHospitalIds.length > 0 && (
          <span className="text-teal-700 font-bold">
            {comparedHospitalIds.length} hospital(s) selected for comparison
          </span>
        )}
      </div>

      {/* Hospital Cards Grid */}
      {filteredHospitals.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredHospitals.map((hospital) => (
            <HospitalCard
              key={hospital.id}
              hospital={hospital}
              onEstimateCost={(h) => setEstimatingHospital(h)}
              onBookAppointment={(h) => {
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
            Try adjusting your budget limit, clearing the medical department filter, or resetting search keywords.
          </p>
          <button
            onClick={() => {
              setSearchQuery("");
              setSelectedBudgetTier("All");
              setSelectedSpecialty("All");
              setMaxBudget(2000);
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
          familyMembers={initialFamilyMembers}
          initialHospital={bookingHospital}
          onSaveAppointment={(data) => {
            alert(`Appointment requested successfully for ${data.memberName} at ${data.hospitalName}! Automated reminders are active.`);
          }}
        />
      )}

    </div>
  );
}
