"use client";

import React, { useState } from "react";
import { Biomarker } from "@/types";
import { CheckCircle2, AlertTriangle, AlertOctagon, HelpCircle, ChevronDown, ChevronUp } from "lucide-react";

interface BiomarkerCardProps {
  biomarker: Biomarker;
}

export default function BiomarkerCard({ biomarker }: BiomarkerCardProps) {
  const [expanded, setExpanded] = useState<boolean>(false);

  const getStatusBadge = (status: Biomarker["status"]) => {
    switch (status) {
      case "Normal":
        return {
          bg: "bg-emerald-50 border-emerald-200 text-emerald-800",
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-600" />,
          label: "Normal / Healthy",
        };
      case "Low":
        return {
          bg: "bg-amber-50 border-amber-200 text-amber-800",
          icon: <AlertTriangle className="w-4 h-4 text-amber-600" />,
          label: "Below Normal (Low)",
        };
      case "High":
        return {
          bg: "bg-amber-50 border-amber-200 text-amber-800",
          icon: <AlertTriangle className="w-4 h-4 text-amber-600" />,
          label: "Above Normal (High)",
        };
      case "Critical":
        return {
          bg: "bg-rose-50 border-rose-300 text-rose-800",
          icon: <AlertOctagon className="w-4 h-4 text-rose-600" />,
          label: "Attention Needed (Critical)",
        };
      case "Not Determined":
        return {
          bg: "bg-slate-100 border-slate-300 text-slate-700",
          icon: <HelpCircle className="w-4 h-4 text-slate-500" />,
          label: "Range Not Stated",
        };
      default:
        return {
          bg: "bg-slate-50 border-slate-200 text-slate-800",
          icon: <HelpCircle className="w-4 h-4 text-slate-500" />,
          label: status,
        };
    }
  };

  const statusInfo = getStatusBadge(biomarker.status);

  return (
    <div className={`rounded-2xl border transition-all duration-150 p-4 ${
      biomarker.status === "Critical"
        ? "border-rose-200 bg-rose-50/30"
        : biomarker.status === "Low" || biomarker.status === "High"
        ? "border-amber-200 bg-amber-50/20"
        : "border-slate-200 bg-white"
    }`}>
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="flex items-center space-x-2">
            <h4 className="font-bold text-slate-900 text-base">{biomarker.name}</h4>
            <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
              {biomarker.category}
            </span>
          </div>
          <span className="text-xs text-slate-500 block mt-0.5">
            Standard Reference Range: <strong className="text-slate-700">{biomarker.normalRange} {biomarker.unit}</strong>
          </span>
        </div>

        {/* Value & Status Pill */}
        <div className="flex items-center space-x-3 self-start sm:self-auto">
          <div className="text-right">
            <span className="text-xl font-black text-slate-900">{biomarker.value}</span>
            <span className="text-xs font-semibold text-slate-500 ml-1">{biomarker.unit}</span>
          </div>

          <div className={`flex items-center space-x-1.5 px-3 py-1 rounded-full border text-xs font-bold ${statusInfo.bg}`}>
            {statusInfo.icon}
            <span>{statusInfo.label}</span>
          </div>
        </div>
      </div>

      {/* Simplified Health Explanation */}
      <div className="mt-3.5 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs leading-relaxed text-slate-700">
        <p className="font-semibold text-slate-900 mb-1">
          💡 What this means in simple words:
        </p>
        <p>{biomarker.explanation}</p>
      </div>

      {/* Clinical significance toggle */}
      <div className="mt-2.5">
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center space-x-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
        >
          <span>{expanded ? "Hide health impact details" : "Why is this value important?"}</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {expanded && (
          <div className="mt-2 p-3 bg-white rounded-xl border border-teal-200 text-xs text-slate-600 leading-relaxed animate-in fade-in duration-100">
            <strong className="text-teal-900 block mb-1">Clinical Significance & Impact:</strong>
            {biomarker.clinicalSignificance}
          </div>
        )}
      </div>
    </div>
  );
}
