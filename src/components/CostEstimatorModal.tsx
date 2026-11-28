"use client";

import React, { useState } from "react";
import { Hospital, TreatmentCost } from "@/types";
import { formatCurrency } from "@/lib/utils";
import { 
  X, 
  Calculator, 
  HelpCircle, 
  ShieldCheck, 
  CreditCard, 
  Info,
  CheckCircle2,
  FileCheck2
} from "lucide-react";

interface CostEstimatorModalProps {
  hospital: Hospital | null;
  onClose: () => void;
  onBookAppointment: (hospital: Hospital, procedure?: string) => void;
}

export default function CostEstimatorModal({
  hospital,
  onClose,
  onBookAppointment,
}: CostEstimatorModalProps) {
  if (!hospital) return null;

  const treatmentKeys = Object.keys(hospital.treatmentCosts);
  const [selectedProcedure, setSelectedProcedure] = useState<string>(treatmentKeys[0] || "General Consultation");
  const [roomType, setRoomType] = useState<"General Shared" | "Single Private" | "Deluxe Suite">("Single Private");
  const [stayDays, setStayDays] = useState<number>(2);
  const [hasInsurance, setHasInsurance] = useState<boolean>(true);

  const currentCost: TreatmentCost = hospital.treatmentCosts[selectedProcedure] || {
    procedureName: selectedProcedure,
    minCost: hospital.consultationFee * 8,
    maxCost: hospital.consultationFee * 18,
    averageCost: hospital.consultationFee * 12,
    consultationFee: hospital.consultationFee,
    diagnosticCostEst: 2000,
    roomRentPerDay: hospital.budgetTier === "Premium" ? 7500 : hospital.budgetTier === "Moderate" ? 3500 : 1500,
  };

  let roomMultiplier = 1;
  if (roomType === "General Shared") roomMultiplier = 0.75;
  if (roomType === "Deluxe Suite") roomMultiplier = 1.8;

  const calculatedDailyRoom = Math.round(currentCost.roomRentPerDay * roomMultiplier);
  const totalRoomCost = calculatedDailyRoom * stayDays;
  const estimatedMinTotal = Math.round(currentCost.minCost + totalRoomCost * 0.85);
  const estimatedMaxTotal = Math.round(currentCost.maxCost + totalRoomCost * 1.15);
  const estimatedAvgTotal = Math.round(currentCost.averageCost + totalRoomCost);

  // Insurance estimated copay
  const estimatedPatientCopay = hasInsurance ? Math.round(estimatedAvgTotal * 0.15) : estimatedAvgTotal;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
        
        {/* Modal Header */}
        <div className="p-6 bg-slate-900 text-white rounded-t-3xl flex items-start justify-between relative overflow-hidden">
          <div className="relative z-10">
            <div className="flex items-center space-x-2 text-teal-400 text-xs font-bold uppercase tracking-wider mb-1">
              <Calculator className="w-4 h-4" />
              <span>Smart Medical Expense Estimator</span>
            </div>
            <h2 className="text-xl font-bold">{hospital.name}</h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Transparent cost breakdown for medical treatments and hospital stays.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-full hover:bg-slate-800 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Form Controls */}
        <div className="p-6 space-y-6">
          
          {/* Procedure Picker */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              Select Medical Treatment or Procedure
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

          {/* Grid of Options: Room Type & Stay Duration */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Room Category
              </label>
              <select
                value={roomType}
                onChange={(e) => setRoomType(e.target.value as any)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 text-sm font-medium focus:ring-2 focus:ring-teal-500"
              >
                <option value="General Shared">General Shared Ward (Subsidized)</option>
                <option value="Single Private">Single Private Room (Standard)</option>
                <option value="Deluxe Suite">Deluxe / Suite Room (Premium)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Estimated Hospital Stay (Days)
              </label>
              <div className="flex items-center space-x-2">
                <input
                  type="range"
                  min="1"
                  max="14"
                  value={stayDays}
                  onChange={(e) => setStayDays(Number(e.target.value))}
                  className="w-full accent-teal-600"
                />
                <span className="w-12 text-center font-bold text-sm bg-slate-100 py-1.5 rounded-lg text-slate-800">
                  {stayDays} d
                </span>
              </div>
            </div>
          </div>

          {/* Health Insurance Checkbox */}
          <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200 flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <ShieldCheck className="w-5 h-5 text-teal-600" />
              <div>
                <p className="text-sm font-bold text-teal-900">Health Insurance / Mediclaim</p>
                <p className="text-xs text-teal-700">Hospital supports Cashless TPA Network approval</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={hasInsurance}
                onChange={(e) => setHasInsurance(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-teal-600"></div>
            </label>
          </div>

          {/* Itemized Estimate Breakdown */}
          <div className="border border-slate-200 rounded-2xl p-5 bg-slate-50/50 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Itemized Cost Components (Approx.)
            </h4>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Base Medical Procedure / Surgery:</span>
                <span className="font-semibold text-slate-800">{formatCurrency(currentCost.averageCost)}</span>
              </div>

              <div className="flex justify-between text-slate-600">
                <span>Doctor & Surgical Team Consultation:</span>
                <span className="font-semibold text-slate-800">{formatCurrency(currentCost.consultationFee)}</span>
              </div>

              <div className="flex justify-between text-slate-600">
                <span>Pre-op Blood Tests & Diagnostic Imaging:</span>
                <span className="font-semibold text-slate-800">{formatCurrency(currentCost.diagnosticCostEst)}</span>
              </div>

              <div className="flex justify-between text-slate-600">
                <span>Room Charges ({stayDays} days @ {formatCurrency(calculatedDailyRoom)}/day):</span>
                <span className="font-semibold text-slate-800">{formatCurrency(totalRoomCost)}</span>
              </div>
            </div>

            {/* Total Estimated Cost Banner */}
            <div className="pt-3 border-t border-slate-200 mt-2">
              <div className="p-4 bg-white rounded-xl border border-teal-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                    Estimated Total Budget Range
                  </span>
                  <div className="text-2xl font-black text-slate-900">
                    {formatCurrency(estimatedMinTotal)} - {formatCurrency(estimatedMaxTotal)}
                  </div>
                  <span className="text-xs text-teal-700 font-medium">
                    Average baseline estimate: {formatCurrency(estimatedAvgTotal)}
                  </span>
                </div>

                {hasInsurance && (
                  <div className="bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl text-right">
                    <span className="text-xs font-bold text-emerald-800 block">Est. Out-of-Pocket Co-Pay</span>
                    <span className="text-base font-black text-emerald-700">
                      ~ {formatCurrency(estimatedPatientCopay)}
                    </span>
                    <span className="text-[10px] text-emerald-600 block">(Remaining 85% via Insurance)</span>
                  </div>
                )}
              </div>
            </div>

            {/* Practical Patient Tip */}
            <div className="flex items-start space-x-2 text-xs text-slate-500 pt-1">
              <Info className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
              <span>
                Tip: Estimates include routine anesthesia and standard surgical consumables. Complex implants or prolonged ICU care are billed as per actual usage.
              </span>
            </div>
          </div>

        </div>

        {/* Modal Footer Actions */}
        <div className="p-6 bg-slate-50 border-t border-slate-200 rounded-b-3xl flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors"
          >
            Close Calculator
          </button>
          
          <button
            onClick={() => {
              onClose();
              onBookAppointment(hospital, selectedProcedure);
            }}
            className="w-full sm:w-auto flex items-center justify-center space-x-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold shadow-md shadow-teal-600/20 transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Proceed to Book Consultation</span>
          </button>
        </div>

      </div>
    </div>
  );
}
