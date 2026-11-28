"use client";

import React from "react";
import { Hospital } from "@/types";
import { formatCurrency } from "@/lib/utils";
import { 
  Star, 
  MapPin, 
  ShieldCheck, 
  Bed, 
  Calculator, 
  CalendarCheck, 
  PhoneCall, 
  CheckCircle2,
  AlertCircle
} from "lucide-react";

interface HospitalCardProps {
  hospital: Hospital;
  onEstimateCost: (hospital: Hospital) => void;
  onBookAppointment: (hospital: Hospital) => void;
  onToggleCompare: (hospitalId: string) => void;
  isCompared: boolean;
}

export default function HospitalCard({
  hospital,
  onEstimateCost,
  onBookAppointment,
  onToggleCompare,
  isCompared,
}: HospitalCardProps) {
  const getBudgetBadge = (tier: Hospital["budgetTier"]) => {
    switch (tier) {
      case "Budget-Friendly":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "Moderate":
        return "bg-sky-50 text-sky-700 border-sky-200";
      case "Premium":
        return "bg-purple-50 text-purple-700 border-purple-200";
      default:
        return "bg-slate-50 text-slate-700 border-slate-200";
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col">
      {/* Top Banner Image & Tags */}
      <div className="relative h-48 w-full bg-slate-100 overflow-hidden">
        <img
          src={hospital.image}
          alt={hospital.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        
        {/* Budget & Distance Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-2">
          <span className={`px-2.5 py-1 rounded-full text-xs font-bold border backdrop-blur-md ${getBudgetBadge(hospital.budgetTier)}`}>
            {hospital.budgetTier}
          </span>
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white/90 text-slate-800 backdrop-blur-md">
            📍 {hospital.distanceKm} km away
          </span>
        </div>

        {/* Compare Checkbox */}
        <div className="absolute top-3 right-3">
          <button
            onClick={() => onToggleCompare(hospital.id)}
            className={`flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold shadow-sm backdrop-blur-md transition-colors ${
              isCompared
                ? "bg-teal-600 text-white"
                : "bg-white/90 text-slate-700 hover:bg-white"
            }`}
          >
            <span>{isCompared ? "✓ Compared" : "+ Compare"}</span>
          </button>
        </div>

        {/* Rating and Reviews on Image Bottom */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white">
          <div className="flex items-center space-x-1.5 bg-black/40 backdrop-blur-md px-2.5 py-1 rounded-lg">
            <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
            <span className="text-sm font-bold">{hospital.rating}</span>
            <span className="text-xs text-slate-300">({hospital.reviewCount} Google reviews)</span>
          </div>
          {hospital.emergency24x7 && (
            <span className="text-xs font-semibold bg-rose-600/90 text-white px-2 py-1 rounded-md flex items-center space-x-1">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
              <span>24/7 ER Ready</span>
            </span>
          )}
        </div>
      </div>

      {/* Content Body */}
      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        <div>
          {/* Hospital Title */}
          <h3 className="text-lg font-bold text-slate-900 group-hover:text-teal-600 transition-colors">
            {hospital.name}
          </h3>
          <p className="text-xs text-slate-500 font-medium mt-0.5">{hospital.tagline}</p>
          <div className="flex items-start space-x-1.5 text-xs text-slate-600 mt-2">
            <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
            <span>{hospital.address}</span>
          </div>

          {/* Pricing Highlight */}
          <div className="mt-3.5 p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
            <div>
              <span className="text-xs text-slate-500 font-medium block">OPD Consultation Fee</span>
              <span className="text-base font-bold text-slate-900">
                {formatCurrency(hospital.consultationFee)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-500 font-medium block">Available ICU Beds</span>
              <span className="text-sm font-bold text-teal-700 flex items-center justify-end space-x-1">
                <Bed className="w-3.5 h-3.5" />
                <span>{hospital.icuBedsAvailable} ICU / {hospital.generalBedsAvailable} Gen</span>
              </span>
            </div>
          </div>

          {/* Specialties Badges */}
          <div className="mt-3">
            <p className="text-xs font-bold text-slate-700 mb-1.5">Specialties & Departments:</p>
            <div className="flex flex-wrap gap-1.5">
              {hospital.specialties.slice(0, 4).map((spec) => (
                <span
                  key={spec}
                  className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-xs font-medium"
                >
                  {spec}
                </span>
              ))}
              {hospital.specialties.length > 4 && (
                <span className="px-2 py-0.5 bg-slate-100 text-slate-500 rounded-md text-xs">
                  +{hospital.specialties.length - 4} more
                </span>
              )}
            </div>
          </div>

          {/* Facilities & Insurance */}
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600">
            {hospital.cashlessInsurance && (
              <span className="flex items-center space-x-1 text-emerald-700 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Cashless TPA Accepted</span>
              </span>
            )}
            {hospital.accreditations.map((acc) => (
              <span key={acc} className="flex items-center space-x-1 text-slate-600">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
                <span>{acc}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
          <button
            onClick={() => onEstimateCost(hospital)}
            className="flex items-center justify-center space-x-1.5 px-3 py-2.5 rounded-xl text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 transition-colors"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Estimate Expense</span>
          </button>
          
          <button
            onClick={() => onBookAppointment(hospital)}
            className="flex items-center justify-center space-x-1.5 px-3 py-2.5 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 shadow-xs transition-colors"
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>Book Visit</span>
          </button>
        </div>

      </div>
    </div>
  );
}
