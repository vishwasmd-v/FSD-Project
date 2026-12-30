"use client";

import React, { useState, useEffect } from "react";
import { FamilyMember, ReportAnalysisResult } from "@/types";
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
  CalendarCheck,
  Lock,
  Trash2,
  AlertCircle,
  History,
  Download,
} from "lucide-react";
import Link from "next/link";
import {
  AUTH_CHANGE_EVENT,
  authApi,
  clearStoredAuth,
  familyApi,
  getStoredToken,
  reportsApi,
} from "@/lib/api";

export default function ReportAnalyzerPage() {
  const [currentReport, setCurrentReport] = useState<ReportAnalysisResult | null>(null);
  const [savedReports, setSavedReports] = useState<ReportAnalysisResult[]>([]);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLoadingInitial, setIsLoadingInitial] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>("All");
  const [showFullExtractedText, setShowFullExtractedText] = useState<boolean>(false);

  const resetReportSessionState = () => {
    setCurrentReport(null);
    setSavedReports([]);
    setFamilyMembers([]);
    setFilterCategory("All");
    setShowFullExtractedText(false);
    setIsAuthenticated(false);
  };

  const loadUserContext = async () => {
    const token = getStoredToken();
    if (!token) {
      resetReportSessionState();
      setIsLoadingInitial(false);
      return;
    }

    setIsLoadingInitial(true);
    try {
      const meRes = await authApi.getMe();
      if (!meRes?.success || !meRes?.user) {
        clearStoredAuth();
        resetReportSessionState();
        return;
      }

      setIsAuthenticated(true);
      const [famRes, repRes] = await Promise.all([
        familyApi.getFamilyMembers(),
        reportsApi.getReports(),
      ]);

      setFamilyMembers(famRes?.data || []);
      const list = repRes?.data || [];
      setSavedReports(list);
      setCurrentReport(list[0] || null);
      setFilterCategory("All");
    } catch (err: any) {
      if (err?.status === 401 || err?.status === 403 || !getStoredToken()) {
        clearStoredAuth();
        resetReportSessionState();
      } else {
        setErrorMessage(err?.message || "Unable to load your saved medical reports.");
      }
    } finally {
      setIsLoadingInitial(false);
    }
  };

  useEffect(() => {
    loadUserContext();

    const handleAuthSync = () => {
      loadUserContext();
    };
    window.addEventListener(AUTH_CHANGE_EVENT, handleAuthSync);
    window.addEventListener("storage", handleAuthSync);
    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, handleAuthSync);
      window.removeEventListener("storage", handleAuthSync);
    };
  }, []);

  const handleAnalyze = async (payload: {
    reportText?: string;
    fileName?: string;
    file?: File;
    memberId?: string;
    userConsent: boolean;
  }) => {
    const token = getStoredToken();
    if (!token) {
      resetReportSessionState();
      setErrorMessage("Please sign in to upload or analyze medical reports.");
      return;
    }

    setIsAnalyzing(true);
    setErrorMessage(null);
    try {
      const uploadFile =
        payload.file ||
        (payload.reportText
          ? new File([payload.reportText], payload.fileName || "Pasted_Lab_Report.txt", {
              type: "text/plain",
            })
          : null);

      if (!uploadFile) {
        throw new Error("Please upload a medical document or paste report text.");
      }

      const formData = new FormData();
      formData.append("report", uploadFile);
      if (payload.memberId) {
        formData.append("member_id", payload.memberId);
      }
      formData.append("report_type", "Medical Report");
      formData.append("user_consent", String(payload.userConsent));

      const res = await reportsApi.uploadReport(formData);
      if (res.success && res.data) {
        setCurrentReport(res.data);
        setSavedReports((prev) => [res.data, ...prev.filter((r) => r.id !== res.data.id)]);
        setFilterCategory("All");
        setShowFullExtractedText(false);
        return;
      }

      throw new Error(
        res.message || "Unable to read or analyze this document. Please upload a clear PDF, JPG, JPEG, or PNG."
      );
    } catch (err: any) {
      if (err?.status === 401 || err?.status === 403 || !getStoredToken()) {
        clearStoredAuth();
        resetReportSessionState();
      } else {
        setCurrentReport(null);
      }
      setErrorMessage(
        err?.message || "Unable to read or process this report. Please upload a clearer document."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDeleteReport = async (reportId: string) => {
    if (!confirm("Permanently delete this medical report and its analysis from secure storage?")) return;
    try {
      await reportsApi.deleteReport(reportId);
      const remaining = savedReports.filter((r) => r.id !== reportId);
      setSavedReports(remaining);
      if (currentReport?.id === reportId) {
        setCurrentReport(remaining[0] || null);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to delete medical report.");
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
            Upload your laboratory blood tests, thyroid panels, or lipid profiles (PDF, JPG, JPEG, PNG).
            Our backend extracts printed values via OCR, compares only against your report&apos;s stated intervals, and prepares questions for your doctor.
          </p>
        </div>
      </div>

      {/* Authentication Gate Notice */}
      {!isLoadingInitial && !isAuthenticated && (
        <div className="bg-amber-50 border border-amber-200 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start space-x-3">
            <Lock className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-amber-950">Authentication Required for Private Report Uploads</h3>
              <p className="text-xs text-amber-800 mt-0.5">
                Medical reports contain sensitive personal health records and are stored privately in our encrypted database and private storage under your session. Sign in to upload PDF/JPG/PNG files and save your history.
              </p>
            </div>
          </div>
          <Link
            href="/login"
            className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold whitespace-nowrap shadow-xs text-center"
          >
            Sign In / Register
          </Link>
        </div>
      )}

      {/* Upload Error Banner */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <div>
            <span className="block text-sm">Report Processing Failed</span>
            <span className="font-medium text-rose-700">{errorMessage}</span>
          </div>
        </div>
      )}

      {/* Upload Component */}
      <ReportUploader
        onAnalyze={handleAnalyze}
        isAnalyzing={isAnalyzing}
        familyMembers={familyMembers}
        disabled={!isAuthenticated}
      />

      {/* Saved Reports History Bar */}
      {savedReports.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200/90 p-5 space-y-3 shadow-xs">
          <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-slate-600">
            <History className="w-4 h-4 text-teal-600" />
            <span>Your Saved Medical Reports ({savedReports.length})</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {savedReports.map((rep) => (
              <div
                key={rep.id}
                className={`flex items-center space-x-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-all max-w-full ${
                  currentReport?.id === rep.id
                    ? "bg-teal-50 border-teal-400 text-teal-900"
                    : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setCurrentReport(rep);
                    setFilterCategory("All");
                  }}
                  className="text-left truncate max-w-[200px] sm:max-w-xs"
                >
                  <span>{rep.fileName}</span>
                  <span className="text-[10px] text-slate-500 ml-1.5">({rep.uploadDate})</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteReport(rep.id)}
                  title="Delete report"
                  className="text-slate-400 hover:text-rose-600 p-0.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Analysis Result Output */}
      {currentReport ? (
        <div className="space-y-8 animate-in fade-in duration-300">
          {/* AI Availability Notice */}
          {currentReport.aiAvailable === false && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start space-x-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block">AI Interpretation Unavailable — Showing Direct OCR Extraction</span>
                  <span>{currentReport.aiStatusMessage}</span>
                </div>
              </div>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={async () => {
                  setIsAnalyzing(true);
                  setErrorMessage(null);
                  try {
                    const res = await reportsApi.analyzeReport(currentReport.id);
                    if (res?.success && res?.data) {
                      setCurrentReport(res.data);
                      setSavedReports((prev) =>
                        prev.map((r) => (r.id === res.data.id ? res.data : r))
                      );
                    }
                  } catch (err: any) {
                    setErrorMessage(err?.message || "Failed to re-analyze report.");
                  } finally {
                    setIsAnalyzing(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-bold whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {isAnalyzing ? "Analyzing..." : "Retry AI Analysis"}
              </button>
            </div>
          )}

          {/* Executive Health Summary Card */}
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-slate-900">{currentReport.reportType}</h2>
                  <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-medium break-all">
                    {currentReport.fileName}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Patient: <strong className="text-slate-800">{currentReport.patientName}</strong>{" "}
                  {currentReport.patientAge ? `(${currentReport.patientAge} yrs)` : ""} • Date: {currentReport.uploadDate}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => reportsApi.downloadReport(currentReport.id, currentReport.fileName).catch((e) => setErrorMessage(e.message))}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-teal-600" />
                  <span>Download</span>
                </button>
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
                <span>Report Findings Summary</span>
              </span>
              <p className="text-sm font-medium text-slate-800 leading-relaxed">
                {currentReport.overallHealthSummary}
              </p>
            </div>

            {/* Extracted OCR Text Viewer (Full text without premature truncation) */}
            {(currentReport.extractedText || currentReport.extracted_text_preview) && (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    OCR Extracted Document Text
                  </span>
                  {(currentReport.extractedText || currentReport.extracted_text_preview || "").length > 500 && (
                    <button
                      type="button"
                      onClick={() => setShowFullExtractedText((prev) => !prev)}
                      className="text-[11px] font-bold text-teal-700 hover:underline"
                    >
                      {showFullExtractedText ? "Collapse View" : "View Full Extracted Text"}
                    </button>
                  )}
                </div>
                <pre
                  className={`text-xs text-slate-700 whitespace-pre-wrap font-mono overflow-y-auto ${
                    showFullExtractedText ? "max-h-[32rem]" : "max-h-40"
                  }`}
                >
                  {currentReport.extractedText || currentReport.extracted_text_preview}
                </pre>
              </div>
            )}

            {/* Quick Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-xs text-slate-500 font-semibold block">Extracted Parameters</span>
                <span className="text-2xl font-black text-slate-900">{currentReport.biomarkers.length}</span>
              </div>
              <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-100">
                <span className="text-xs text-emerald-700 font-semibold block">Within Stated Range</span>
                <span className="text-2xl font-black text-emerald-800">{currentReport.normalCount}</span>
              </div>
              <div className="p-3 bg-rose-50 rounded-2xl border border-rose-100">
                <span className="text-xs text-rose-700 font-semibold block">Outside Stated Range</span>
                <span className="text-2xl font-black text-rose-800">{currentReport.abnormalCount}</span>
              </div>
              <div className="p-3 bg-indigo-50 rounded-2xl border border-indigo-100">
                <span className="text-xs text-indigo-700 font-semibold block">Evidenced Deficiencies</span>
                <span className="text-2xl font-black text-indigo-800">{currentReport.nutritionalInsights.length}</span>
              </div>
            </div>
          </div>

          {/* Section: Biomarkers Breakdown */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold text-slate-900">
                  {["Blood Test", "Complete Blood Count", "Lipid Profile", "Metabolic Panel", "Thyroid Profile"].some((t) =>
                    currentReport.reportType?.toLowerCase().includes(t.toLowerCase())
                  )
                    ? "Extracted Biomarker Values & Report Reference Intervals"
                    : "Extracted Clinical Findings & Report Details"}
                </h3>
                <p className="text-xs text-slate-500">
                  Facts and findings are extracted strictly from your uploaded document without invented diagnoses or ranges.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5 pb-1">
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

            {filteredBiomarkers.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredBiomarkers.map((biomarker, idx) => (
                  <BiomarkerCard key={idx} biomarker={biomarker} />
                ))}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                No structured line items matched in this document. Review the summary above or share your full document with your physician.
              </div>
            )}
          </div>

          {/* Section: Nutritional Guidance & Deficiencies (Only shown when genuinely evidenced) */}
          <NutritionalGuidanceCard insights={currentReport.nutritionalInsights} />

          {/* Section: Doctor Follow-up & Next Steps */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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

            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
              <div className="flex items-center space-x-2.5 text-teal-700">
                <ListOrdered className="w-5 h-5" />
                <h4 className="text-base font-bold text-slate-900">
                  Recommended Next Steps
                </h4>
              </div>
              <p className="text-xs text-slate-500">
                Practical steps to prepare for physician review.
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
      ) : (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-3">
          <FileText className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">No Report Loaded Yet</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Upload a real laboratory report (PDF, JPG, JPEG, or PNG) above to extract values via OCR. MediWise will never display synthetic or preloaded deficiencies when no report has been analyzed.
          </p>
        </div>
      )}
    </div>
  );
}
