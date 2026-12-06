"use client";

import React, { useState } from "react";
import { FamilyMember } from "@/types";
import { UploadCloud, Sparkles, AlertCircle, RefreshCw, ShieldCheck, User } from "lucide-react";

interface ReportUploaderProps {
  onAnalyze: (payload: {
    reportText?: string;
    fileName?: string;
    file?: File;
    memberId?: string;
    userConsent: boolean;
  }) => void;
  isAnalyzing: boolean;
  familyMembers?: FamilyMember[];
}

const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_EXTS = [".pdf", ".jpg", ".jpeg", ".png", ".webp", ".txt", ".md"];

export default function ReportUploader({
  onAnalyze,
  isAnalyzing,
  familyMembers = [],
}: ReportUploaderProps) {
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [rawText, setRawText] = useState<string>("");
  const [showRawTextInput, setShowRawTextInput] = useState<boolean>(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string>("");
  const [consentChecked, setConsentChecked] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelected(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) {
      handleFileSelected(file);
    }
  };

  const handleFileSelected = (file: File) => {
    setValidationError(null);

    if (!consentChecked) {
      setValidationError("Please confirm patient consent below before uploading a medical document.");
      return;
    }

    const fileNameLower = file.name.toLowerCase();
    const hasValidExt = ALLOWED_EXTS.some((ext) => fileNameLower.endsWith(ext));
    if (!hasValidExt) {
      setValidationError("Unsupported file format. Supported formats: PDF, JPG, JPEG, PNG, WebP, TXT, or MD.");
      return;
    }

    if (file.size > MAX_SIZE_BYTES) {
      setValidationError("File size exceeds the 10 MB limit. Please upload a smaller scan.");
      return;
    }

    if (file.size === 0) {
      setValidationError("The selected file is empty.");
      return;
    }

    if (fileNameLower.endsWith(".txt") || fileNameLower.endsWith(".md")) {
      file
        .text()
        .then((text) => {
          onAnalyze({
            reportText: text,
            fileName: file.name,
            memberId: selectedMemberId || undefined,
            userConsent: consentChecked,
          });
        })
        .catch(() => {
          onAnalyze({
            file,
            fileName: file.name,
            memberId: selectedMemberId || undefined,
            userConsent: consentChecked,
          });
        });
      return;
    }

    onAnalyze({
      file,
      fileName: file.name,
      memberId: selectedMemberId || undefined,
      userConsent: consentChecked,
    });
  };

  const handleRawTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    if (!consentChecked) {
      setValidationError("Please confirm patient consent before analyzing medical values.");
      return;
    }
    if (!rawText.trim()) return;
    onAnalyze({
      reportText: rawText.trim(),
      fileName: "Pasted_Lab_Report.txt",
      memberId: selectedMemberId || undefined,
      userConsent: consentChecked,
    });
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
            <Sparkles className="w-5 h-5 text-teal-600" />
            <span>Upload Medical Document or Lab Report</span>
          </h3>
          <p className="text-xs text-slate-500">
            Supports any medical report: Blood panels, MRI/X-Ray/CT scans, prescriptions, discharge summaries (PDF, JPG, PNG, WebP, TXT, MD).
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowRawTextInput(!showRawTextInput);
            setValidationError(null);
          }}
          className="text-xs font-semibold text-teal-700 hover:text-teal-800 self-start sm:self-auto py-1.5 px-2"
        >
          {showRawTextInput ? "Use File Upload Instead" : "Or Paste Report Text Directly"}
        </button>
      </div>

      {/* Family Member Selector & Privacy Consent */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
        <div>
          <label className="text-xs font-bold text-slate-700 flex items-center space-x-1.5 mb-1.5">
            <User className="w-3.5 h-3.5 text-teal-600" />
            <span>Patient Profile (Optional — defaults to Self)</span>
          </label>
          <select
            value={selectedMemberId}
            onChange={(e) => setSelectedMemberId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold focus:ring-2 focus:ring-teal-500"
          >
            <option value="">My Own Profile (Self)</option>
            {familyMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.relationship}{m.age ? `, ${m.age} yrs` : ""})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-start space-x-2.5 pt-1 md:pt-5">
          <input
            id="report-ai-consent"
            type="checkbox"
            checked={consentChecked}
            onChange={(e) => {
              setConsentChecked(e.target.checked);
              if (e.target.checked) setValidationError(null);
            }}
            className="mt-0.5 w-4 h-4 rounded-sm border-slate-300 text-teal-600 accent-teal-600 cursor-pointer shrink-0"
          />
          <label htmlFor="report-ai-consent" className="text-xs text-slate-700 leading-snug cursor-pointer">
            <span className="font-bold text-slate-900 flex items-center space-x-1">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-600 inline mr-1" />
              Patient Privacy Consent:
            </span>
            I consent to secure OCR text extraction and educational AI explanation of this medical report.
          </label>
        </div>
      </div>

      {validationError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {!showRawTextInput ? (
        /* Drag & Drop Box */
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          className={`relative border-2 border-dashed rounded-2xl p-8 text-center transition-all ${
            dragActive
              ? "border-teal-500 bg-teal-50/50"
              : "border-slate-300 hover:border-slate-400 bg-slate-50/50"
          }`}
        >
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,application/pdf,image/png,image/jpeg,image/webp,text/plain,text/markdown"
            onChange={handleFileChange}
            disabled={isAnalyzing}
            id="file-upload-input"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
          />

          <div className="flex flex-col items-center justify-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-teal-100 text-teal-700 flex items-center justify-center shadow-xs">
              {isAnalyzing ? (
                <RefreshCw className="w-7 h-7 animate-spin" />
              ) : (
                <UploadCloud className="w-7 h-7" />
              )}
            </div>

            <div>
              <p className="text-sm font-bold text-slate-800">
                {isAnalyzing
                  ? "Uploading, running clinical extraction & analyzing..."
                  : "Click to upload or drag & drop medical report"}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                PDF, JPG, PNG, WebP, TXT, or MD (Max 10 MB). Stored privately outside public web root.
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* Raw text paste form */
        <form onSubmit={handleRawTextSubmit} className="space-y-3">
          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Paste lab test lines including reference ranges (e.g. Hemoglobin: 14.2 g/dL (13.0 - 17.0), Fasting Glucose: 92 mg/dL (70 - 99))..."
            className="w-full p-4 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 text-sm focus:ring-2 focus:ring-teal-500"
          />
          <button
            type="submit"
            disabled={isAnalyzing || !rawText.trim()}
            className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-xs disabled:opacity-50"
          >
            {isAnalyzing ? "Analyzing Values..." : "Extract & Explain Values"}
          </button>
        </form>
      )}
    </div>
  );
}
