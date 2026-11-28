"use client";

import React, { useState } from "react";
import { ReportAnalysisResult } from "@/types";
import { sampleReports } from "@/data/sampleReportsData";
import ReportUploader from "@/components/ReportUploader";
import BiomarkerCard from "@/components/BiomarkerCard";
import NutritionalGuidanceCard from "@/components/NutritionalGuidanceCard";
import { 
  FileText, 
  Sparkles, 
  ShieldAlert, 
  CheckCircle2, 
  AlertTriangle, 
  AlertOctagon, 
  Stethoscope, 
  HelpCircle, 
  ListOrdered, 
  Printer, 
  Share2,
  CalendarCheck
} from "lucide-react";
import Link from "next/link";
import { reportsApi } from "@/lib/api";

export default function ReportAnalyzerPage() {
  const [currentReport, setCurrentReport] = useState<ReportAnalysisResult | null>(sampleReports[0]);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [filterCategory, setFilterCategory] = useState<string>("All");

  const handleAnalyze = async (payload: { sampleId?: string; reportText?: string; fileName?: string; file?: File }) => {
    setIsAnalyzing(true);
    try {
      if (payload.file) {
        // Upload authentic document to Express backend /api/reports/upload
        const formData = new FormData();
        formData.append("report", payload.file);
        formData.append("member_id", "1");
        formData.append("report_type", "Comprehensive Diagnostic Panel");
        formData.append("user_consent", "true");

        const res = await reportsApi.uploadReport(formData);
        if (res.success && res.data) {
          setCurrentReport(res.data);
          return;
        }
      }

      // If sample selected or direct text paste
      const response = await fetch("/api/analyze-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (data.success && data.report) {
        setCurrentReport(data.report);
      }
    } catch (err) {
      console.error("Error analyzing report:", err);
      // Fallback gracefully to sample report
      setCurrentReport(sampleReports[0]);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getRiskBadge = (risk: ReportAnalysisResult["riskAssessment"]) => {
    switch (risk) {
      case "Low Risk":
        return {
          bg: "bg-emerald-50 text-emerald-800 border-emerald-300",
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-600" />,
        };
      case "Moderate Risk":
        return {
          bg: "bg-amber-50 text-amber-800 border-amber-300",
          icon: <AlertTriangle className="w-4 h-4 text-amber-600" />,
        };
      case "High Risk Attention Needed":
        return {
          bg: "bg-rose-50 text-rose-800 border-rose-300",
          icon: <AlertOctagon className="w-4 h-4 text-rose-600" />,
        };
      default:
        return {
          bg: "bg-slate-50 text-slate-800 border-slate-300",
          icon: <HelpCircle className="w-4 h-4" />,
        };
    }
  };

  const categories = currentReport
    ? ["All", ...Array.from(new Set(currentReport.biomarkers.map((b) => b.category)))]
    : ["All"];

  const filteredBiomarkers = currentReport
    ? currentReport.biomarkers.filter(
        (b) => filterCategory === "All" || b.category === filterCategory
      )
    : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-teal-950 via-slate-900 to-indigo-950 rounded-3xl p-8 sm:p-10 text-white shadow-xl relative overflow-hidden">
        <div className="max-w-3xl space-y-3 relative z-10">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-bold border border-teal-500/30">
            <FileText className="w-3.5 h-3.5" />
            <span>Module 3: AI-Powered Medical Report Analysis & Explanation</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            Demystify Medical Reports in Simple, Clear Language
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Upload your laboratory blood tests, thyroid panels, or lipid profiles. 
            Our AI extracts clinical values via OCR, highlights normal vs abnormal ranges, 
            identifies nutritional deficiencies, and prepares actionable questions for your doctor.
          </p>
        </div>
      </div>

      {/* Upload Component */}
      <ReportUploader onAnalyze={handleAnalyze} isAnalyzing={isAnalyzing} />

      {/* Analysis Result Output */}
      {currentReport && (
        <div className="space-y-8 animate-in fade-in duration-300">
          
          {/* Executive Health Summary Card */}
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 sm:p-8 space-y-6">
            
            {/* Top Row: Report Details & Risk Level */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-4">
              <div>
                <div className="flex items-center space-x-2">
                  <h2 className="text-xl font-bold text-slate-900">{currentReport.reportType}</h2>
                  <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-medium">
                    {currentReport.fileName}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Patient: <strong className="text-slate-800">{currentReport.patientName}</strong> {currentReport.patientAge ? `(${currentReport.patientAge} yrs)` : ""} • Analyzed Date: {currentReport.uploadDate}
                </p>
              </div>

              {/* Risk Level Badge */}
              <div className="flex items-center space-x-2">
                <div className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-full border text-xs font-bold ${getRiskBadge(currentReport.riskAssessment).bg}`}>
                  {getRiskBadge(currentReport.riskAssessment).icon}
                  <span>{currentReport.riskAssessment}</span>
                </div>
              </div>
            </div>

            {/* Overall Simplified Explanation */}
            <div className="p-4 rounded-2xl bg-teal-50/70 border border-teal-200 space-y-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-800 flex items-center space-x-1.5">
                <Sparkles className="w-4 h-4 text-teal-600" />
                <span>AI Health Summary (Simplified for Patients)</span>
              </span>
              <p className="text-sm font-medium text-slate-800 leading-relaxed">
                {currentReport.overallHealthSummary}
              </p>
            </div>

            {/* Quick Stats: Normal vs Abnormal Biomarkers */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-xs text-slate-500 font-semibold block">Total Parameters</span>
                <span className="text-2xl font-black text-slate-900">{currentReport.biomarkers.length}</span>
              </div>
              <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-100">
                <span className="text-xs text-emerald-700 font-semibold block">Within Normal Range</span>
                <span className="text-2xl font-black text-emerald-800">{currentReport.normalCount}</span>
              </div>
              <div className="p-3 bg-rose-50 rounded-2xl border border-rose-100">
                <span className="text-xs text-rose-700 font-semibold block">Abnormal / Flagged</span>
                <span className="text-2xl font-black text-rose-800">{currentReport.abnormalCount}</span>
              </div>
              <div className="p-3 bg-indigo-50 rounded-2xl border border-indigo-100">
                <span className="text-xs text-indigo-700 font-semibold block">Nutritional Insights</span>
                <span className="text-2xl font-black text-indigo-800">{currentReport.nutritionalInsights.length}</span>
              </div>
            </div>

          </div>

          {/* Section: Biomarkers Breakdown */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold text-slate-900">
                  Biomarker Values & Normal Reference Intervals
                </h3>
                <p className="text-xs text-slate-500">
                  Color-coded indicators: Green (Safe), Amber (Marginal/Borderline), Red (Requires Medical Review).
                </p>
              </div>

              {/* Category Filter Pills */}
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setFilterCategory(cat)}
                    className={`px-3 py-1 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                      filterCategory === cat
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredBiomarkers.map((biomarker, idx) => (
                <BiomarkerCard key={idx} biomarker={biomarker} />
              ))}
            </div>
          </div>

          {/* Section: Nutritional Guidance & Deficiencies */}
          <NutritionalGuidanceCard insights={currentReport.nutritionalInsights} />

          {/* Section: Doctor Follow-up & Next Steps */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Questions to Ask Doctor */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
              <div className="flex items-center space-x-2.5 text-indigo-700">
                <Stethoscope className="w-5 h-5" />
                <h4 className="text-base font-bold text-slate-900">
                  Suggested Questions for Your Doctor
                </h4>
              </div>
              <p className="text-xs text-slate-500">
                Recommended specialist: <strong className="text-slate-800">{currentReport.recommendedSpecialist}</strong>
              </p>
              <ul className="space-y-2 text-xs text-slate-700">
                {currentReport.suggestedQuestionsForDoctor.map((q, qIdx) => (
                  <li key={qIdx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-start space-x-2">
                    <span className="font-bold text-teal-700">{qIdx + 1}.</span>
                    <span>{q}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2">
                <Link
                  href="/hospitals"
                  className="w-full flex items-center justify-center space-x-2 py-2.5 px-4 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
                >
                  <CalendarCheck className="w-4 h-4" />
                  <span>Find a {currentReport.recommendedSpecialist.split(" ")[0]} Hospital</span>
                </Link>
              </div>
            </div>

            {/* Actionable Lifestyle Follow-ups */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
              <div className="flex items-center space-x-2.5 text-teal-700">
                <ListOrdered className="w-5 h-5" />
                <h4 className="text-base font-bold text-slate-900">
                  Recommended Immediate Next Steps
                </h4>
              </div>
              <p className="text-xs text-slate-500">
                Practical everyday actions to prepare for consultation and lifestyle recovery.
              </p>
              <ul className="space-y-2 text-xs text-slate-700">
                {currentReport.actionableFollowUps.map((step, sIdx) => (
                  <li key={sIdx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-start space-x-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>

          </div>

          {/* Mandatory Clinical Disclaimer Alert */}
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start space-x-3 text-xs text-amber-900">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block mb-0.5">Clinical Disclaimer & Patient Safety Notice:</span>
              {currentReport.medicalDisclaimer}
            </div>
          </div>

        </div>
      )}

    </div>
  );
}
