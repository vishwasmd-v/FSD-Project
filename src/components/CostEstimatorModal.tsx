"use client";

import React, { useState } from "react";
import { Hospital } from "@/types";
import { formatCurrency } from "@/lib/utils";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import {
  X,
  Calculator,
  Info,
  AlertCircle,
  PhoneCall,
  Navigation,
  Globe,
} from "lucide-react";

interface CostEstimatorModalProps {
  hospital: Hospital | null;
  onClose: () => void;
}

export default function CostEstimatorModal({
  hospital,
  onClose,
}: CostEstimatorModalProps) {
  if (!hospital) return null;

  const treatmentKeys = Object.keys(hospital.treatmentCosts || {});
  const [selectedProcedure, setSelectedProcedure] = useState<string>(
    treatmentKeys[0] || ""
  );

  const selectedCost = selectedProcedure
    ? hospital.treatmentCosts[selectedProcedure]
    : null;

  const hasVerifiedPricing = Boolean(
    selectedCost &&
      selectedCost.minCost !== null &&
      selectedCost.maxCost !== null
  );

  useBodyScrollLock(true);

  return (
    <div className="fixed inset-0 !mt-0 z-[100] overflow-hidden overscroll-none bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] supports-[height:90dvh]:max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="p-5 sm:p-6 bg-slate-900 text-white flex items-start justify-between gap-3 relative shrink-0">
          <div className="relative z-10 min-w-0">
            <div className="flex items-center space-x-2 text-teal-400 text-xs font-bold uppercase tracking-wider mb-1">
              <Calculator className="w-4 h-4 shrink-0" />
              <span>Hospital Pricing & Cost Verification</span>
            </div>
            <h2 className="text-xl font-bold">{hospital.name}</h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {hospital.locality}, {hospital.city} • Verification:{" "}
              {hospital.verificationStatus === "verified"
                ? "Verified"
                : "Pending Verification"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close popup"
            className="text-slate-400 hover:text-white p-1.5 rounded-full hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 space-y-6 flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain">
          {treatmentKeys.length > 0 ? (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Select Procedure / Treatment
              </label>
              <select
                value={selectedProcedure}
                onChange={(e) => setSelectedProcedure(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 font-medium text-sm focus:ring-2 focus:ring-teal-500 focus:outline-none"
              >
                {treatmentKeys.map((key) => (
                  <option key={key} value={key}>
                    {key}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {hasVerifiedPricing && selectedCost ? (
            <div className="border border-slate-200 rounded-2xl p-5 bg-slate-50/50 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Verified Procedure Estimate
              </h4>

              <div className="p-4 bg-white rounded-xl border border-teal-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                    Reported Range
                  </span>
                  <div className="text-2xl font-black text-slate-900">
                    {formatCurrency(selectedCost.minCost)}
                    {selectedCost.maxCost !== selectedCost.minCost
                      ? ` - ${formatCurrency(selectedCost.maxCost)}`
                      : ""}
                  </div>
                </div>
                {selectedCost.consultationFee ? (
                  <div className="text-right">
                    <span className="text-xs text-slate-500 block">
                      Consultation Fee
                    </span>
                    <span className="text-base font-bold text-teal-700">
                      {formatCurrency(selectedCost.consultationFee)}
                    </span>
                  </div>
                ) : null}
              </div>

              {hospital.consultationOptions && hospital.consultationOptions.length > 0 && (
                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Individual Specialty &amp; Doctor Consultation Fees
                  </h5>
                  <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                    {hospital.consultationOptions.map((opt, idx) => (
                      <div key={`${opt.treatmentName}-${idx}`} className="py-2 flex items-start justify-between gap-3 text-xs">
                        <div>
                          <div className="font-semibold text-slate-800">
                            {opt.doctorName ? `${opt.doctorName}` : opt.treatmentName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {opt.department}
                            {opt.notes && opt.notes.includes("Online") ? " • In-person & online note available" : ""}
                          </div>
                        </div>
                        <span className="font-bold text-teal-700 shrink-0">{opt.displayFee}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-start space-x-2 text-xs text-slate-500 pt-1">
                <Info className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <span>
                  Prices shown reflect verified hospital schedule ranges. Final billing depends on clinical severity and consumables.
                </span>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-amber-50 border border-amber-200 space-y-3">
              <div className="flex items-start space-x-3">
                <AlertCircle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-base font-bold text-amber-950">
                    Price not available – Contact hospital
                  </h4>
                  <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                    Verified treatment pricing for <strong>{hospital.name}</strong> has not been published in our database yet. MediWise strictly avoids fabricating estimated surgery costs or random consultation multipliers.
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-amber-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
                <span>
                  Verification Status:{" "}
                  <strong className="uppercase">
                    {hospital.verificationStatus || "pending"}
                  </strong>
                </span>
                {hospital.phone ? (
                  <a
                    href={`tel:${hospital.phone}`}
                    className="inline-flex items-center space-x-1.5 font-bold text-teal-800 hover:underline"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    <span>{hospital.phone}</span>
                  </a>
                ) : (
                  <span className="font-semibold text-amber-800">
                    Direct phone number pending verification
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Actions */}
        <div className="p-5 sm:p-6 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <a
              href={
                hospital.directionsUrl ||
                `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                  `${hospital.name}, ${hospital.locality}, ${hospital.city}, India`
                )}`
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center space-x-1.5 px-4 py-2.5 rounded-xl border border-teal-200 bg-teal-50 text-teal-800 text-xs font-bold hover:bg-teal-100 transition-colors"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Directions</span>
            </a>

            {hospital.phone && (
              <a
                href={`tel:${hospital.phone}`}
                className="inline-flex items-center justify-center space-x-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-bold hover:bg-slate-100 transition-colors"
              >
                <PhoneCall className="w-3.5 h-3.5 text-teal-700" />
                <span>{hospital.phone}</span>
              </a>
            )}

            {hospital.website && (
              <a
                href={hospital.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center space-x-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-bold hover:bg-slate-100 transition-colors"
              >
                <Globe className="w-3.5 h-3.5 text-teal-700" />
                <span>Website</span>
              </a>
            )}
          </div>

          <button
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-sm font-bold text-white transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
