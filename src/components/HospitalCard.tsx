"use client";

import React from "react";
import { Hospital } from "@/types";
import { formatCurrency } from "@/lib/utils";
import {
  Star,
  MapPin,
  ShieldCheck,
  Calculator,
  CheckCircle2,
} from "lucide-react";

interface HospitalCardProps {
  hospital: Hospital;
  onEstimateCost: (hospital: Hospital) => void;
  onToggleCompare: (hospitalId: string) => void;
  isCompared: boolean;
}

export default function HospitalCard({
  hospital,
  onEstimateCost,
  onToggleCompare,
  isCompared,
}: HospitalCardProps) {
  return (
    <div className="group bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col">
      {/* Top Banner Image & Minimal Badges */}
      <div className="relative h-44 w-full bg-slate-100 overflow-hidden">
        <img
          src={hospital.image}
          alt={hospital.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />

        {/* Essential Top Badges Only */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {hospital.accreditations.slice(0, 1).map((acc) => (
            <span
              key={acc}
              className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/95 text-slate-800 backdrop-blur-md shadow-2xs flex items-center space-x-1"
            >
              <ShieldCheck className="w-3 h-3 text-teal-600" />
              <span>{acc}</span>
            </span>
          ))}
          {hospital.emergency24x7 && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-600/95 text-white backdrop-blur-md shadow-2xs">
              24/7 ER
            </span>
          )}
        </div>

        {/* Rating Badge on Bottom Left (only if rating exists) */}
        {hospital.rating && (
          <div className="absolute bottom-3 left-3 flex items-center space-x-1 bg-black/55 text-white backdrop-blur-md px-2.5 py-1 rounded-lg">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            <span className="text-xs font-bold">{hospital.rating}</span>
          </div>
        )}
      </div>

      {/* Clean Content Body */}
      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        <div className="space-y-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900 group-hover:text-teal-700 transition-colors leading-snug">
              {hospital.name}
            </h3>
            <div className="flex items-center space-x-1.5 text-xs text-slate-500 mt-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">
                {hospital.locality}, {hospital.city}
              </span>
            </div>
          </div>

          {/* Consultation Fee & Insurance Row */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <div>
              {hospital.consultationFee !== null ? (
                <div className="flex items-baseline space-x-1.5">
                  <span className="text-lg font-extrabold text-slate-900">
                    {formatCurrency(hospital.consultationFee)}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">
                    Consultation
                  </span>
                </div>
              ) : (
                <span className="text-xs font-medium text-slate-500">
                  Contact hospital for OPD pricing
                </span>
              )}
            </div>

            {hospital.cashlessInsurance && (
              <span className="inline-flex items-center space-x-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/70">
                <CheckCircle2 className="w-3 h-3" />
                <span>Cashless</span>
              </span>
            )}
          </div>

          {/* Top 3 Specialties Pills */}
          {hospital.specialties.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {hospital.specialties.slice(0, 3).map((spec) => (
                <span
                  key={spec}
                  className="px-2.5 py-0.5 bg-teal-50/70 text-teal-800 border border-teal-100 rounded-full text-[11px] font-semibold"
                >
                  {spec}
                </span>
              ))}
              {hospital.specialties.length > 3 && (
                <span className="px-2 py-0.5 bg-slate-100 text-slate-500 rounded-full text-[11px] font-medium">
                  +{hospital.specialties.length - 3}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Action Buttons: Compare & View Pricing Only (No Book Option) */}
        <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onToggleCompare(hospital.id)}
            className={`flex items-center justify-center space-x-1.5 px-3 py-2.5 rounded-xl text-xs font-bold border transition-colors ${
              isCompared
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <span>{isCompared ? "✓ Compared" : "+ Compare"}</span>
          </button>

          <button
            type="button"
            onClick={() => onEstimateCost(hospital)}
            className="flex items-center justify-center space-x-1.5 px-3 py-2.5 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 shadow-xs transition-colors"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>View Pricing</span>
          </button>
        </div>
      </div>
    </div>
  );
}
