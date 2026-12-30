"use client";

import React from "react";
import { Hospital } from "@/types";
import { formatCurrency } from "@/lib/utils";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { X, Star, MapPin, CheckCircle2, ShieldCheck, Bed, Building2 } from "lucide-react";

interface HospitalComparisonModalProps {
  hospitals: Hospital[];
  onClose: () => void;
  onSelectHospital: (hospital: Hospital) => void;
  onRemoveHospital: (hospitalId: string) => void;
}

export default function HospitalComparisonModal({
  hospitals,
  onClose,
  onSelectHospital,
  onRemoveHospital,
}: HospitalComparisonModalProps) {
  useBodyScrollLock(hospitals.length > 0);
  if (hospitals.length === 0) return null;

  return (
    <div className="fixed inset-0 !mt-0 z-[100] overflow-hidden overscroll-none bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl max-w-5xl w-full max-h-[90vh] supports-[height:90dvh]:max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-5 sm:p-6 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 text-teal-400 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl font-bold">Compare Hospitals Side-by-Side</h2>
              <p className="text-xs text-slate-300">
                Compare budget tiers, ratings, facilities, and critical bed capacity.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="text-slate-400 hover:text-white p-2 rounded-full hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Comparison Grid */}
        <div className="p-5 sm:p-6 flex-1 min-h-0 overflow-y-auto overflow-x-auto overscroll-contain">
          <div className="min-w-[640px] grid grid-cols-4 gap-4 text-sm">
            {/* Criteria Column */}
            <div className="space-y-4 pt-16 font-semibold text-slate-500">
              <div className="h-10 flex items-center">Budget Tier</div>
              <div className="h-10 flex items-center">Google Rating</div>
              <div className="h-10 flex items-center">OPD Consultation Fee</div>
              <div className="h-10 flex items-center">Distance & Locality</div>
              <div className="h-10 flex items-center">Available Beds</div>
              <div className="h-10 flex items-center">Cashless Insurance</div>
              <div className="h-10 flex items-center">Emergency Status</div>
              <div className="h-16 flex items-center">Accreditations</div>
              <div className="h-12 flex items-center">Action</div>
            </div>

            {/* Hospital Columns */}
            {hospitals.map((hosp) => (
              <div
                key={hosp.id}
                className="bg-slate-50/80 rounded-2xl p-4 border border-slate-200/90 flex flex-col space-y-4 relative"
              >
                {/* Remove button */}
                <button
                  onClick={() => onRemoveHospital(hosp.id)}
                  title="Remove from comparison"
                  className="absolute top-3 right-3 text-slate-400 hover:text-rose-600 p-1 rounded-full hover:bg-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>

                {/* Hospital Header */}
                <div className="h-12 flex flex-col justify-center pr-6">
                  <h4 className="font-bold text-slate-900 leading-snug line-clamp-2">
                    {hosp.name}
                  </h4>
                </div>

                {/* Budget Tier */}
                <div className="h-10 flex items-center">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      hosp.budgetTier === "Budget-Friendly"
                        ? "bg-emerald-100 text-emerald-800"
                        : hosp.budgetTier === "Moderate"
                        ? "bg-sky-100 text-sky-800"
                        : hosp.budgetTier === "Premium"
                        ? "bg-purple-100 text-purple-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {hosp.budgetTier === "Unverified" ? "Price Unverified" : hosp.budgetTier}
                  </span>
                </div>

                {/* Rating */}
                <div className="h-10 flex items-center space-x-1.5">
                  <Star className={`w-4 h-4 ${hosp.rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />
                  {hosp.rating ? (
                    <>
                      <span className="font-bold text-slate-900">{hosp.rating}</span>
                      <span className="text-xs text-slate-500">({hosp.reviewCount || 0})</span>
                    </>
                  ) : (
                    <span className="text-xs text-slate-500 font-medium">Unverified</span>
                  )}
                </div>

                {/* Consultation Fee */}
                <div className="h-10 flex items-center font-bold text-slate-900 text-xs">
                  {hosp.consultationFee !== null
                    ? formatCurrency(hosp.consultationFee)
                    : "Price not available – Contact hospital"}
                </div>

                {/* Distance & Locality */}
                <div className="h-10 flex items-center text-xs text-slate-700">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 mr-1 shrink-0" />
                  <span>
                    {hosp.distanceKm !== null ? `${hosp.distanceKm} km ` : ""}({hosp.locality})
                  </span>
                </div>

                {/* Available Beds */}
                <div className="h-10 flex items-center text-xs text-teal-800 font-semibold">
                  <Bed className="w-3.5 h-3.5 mr-1 text-teal-600" />
                  <span>
                    {hosp.icuBedsAvailable !== null
                      ? `${hosp.icuBedsAvailable} ICU / ${hosp.generalBedsAvailable ?? "?"} Gen`
                      : "Unverified"}
                  </span>
                </div>

                {/* Cashless */}
                <div className="h-10 flex items-center">
                  {hosp.cashlessInsurance ? (
                    <span className="flex items-center text-xs font-bold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4 mr-1 text-emerald-600" />
                      Cashless Available
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500">Reimbursement</span>
                  )}
                </div>

                {/* Emergency */}
                <div className="h-10 flex items-center">
                  {hosp.emergency24x7 ? (
                    <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                      24/7 ER Active
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500">Daycare only</span>
                  )}
                </div>

                {/* Accreditations */}
                <div className="h-16 flex flex-wrap gap-1 items-center">
                  {hosp.accreditations.length > 0 ? (
                    hosp.accreditations.map((acc) => (
                      <span
                        key={acc}
                        className="px-2 py-0.5 bg-white border border-slate-200 rounded text-[11px] font-medium text-slate-700"
                      >
                        {acc}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400">Pending verification</span>
                  )}
                </div>

                {/* Action */}
                <div className="h-12 flex items-center">
                  <button
                    onClick={() => {
                      onClose();
                      onSelectHospital(hosp);
                    }}
                    className="w-full py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors"
                  >
                    Select & Estimate
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 text-right shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2 text-sm font-semibold text-slate-700 hover:text-slate-900"
          >
            Close Comparison
          </button>
        </div>

      </div>
    </div>
  );
}
