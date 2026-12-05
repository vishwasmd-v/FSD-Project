"use client";

import React, { useState, useEffect } from "react";
import { FamilyMember } from "@/types";
import { UploadCloud, Sparkles, AlertCircle, RefreshCw, ShieldCheck, User, KeyRound, CheckCircle2, Trash2 } from "lucide-react";
import { getStoredAiKey, setStoredAiKey, clearStoredAiKey } from "@/lib/api";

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

const DEMO_LAB_REPORT = `# MEDICAL LABORATORY REPORT
**Patient name:** Alex Morgan
**Patient ID:** DEMO-2026-0148
**Age / Sex:** 35 years / Female
**Date of report:** 29 Nov 2026
**Specimen:** Blood

### 1. Complete Blood Count (CBC)
| Test | Result | Reference interval | Unit |
|---|---:|---:|---|
| Hemoglobin | 12.8 | 12.0–15.5 | g/dL |
| WBC count | 7.2 | 4.0–11.0 | 10³/µL |
| Platelet count | 250 | 150–400 | 10³/µL |
| RBC count | 4.35 | 3.8–5.2 | 10⁶/µL |
| Hematocrit | 38.5 | 36–46 | % |
| MCV | 88 | 80–100 | fL |

### 2. Blood Glucose
| Test | Result | Reference interval | Unit |
|---|---:|---:|---|
| Fasting blood glucose | 95 | 70–99 | mg/dL |

### 3. Lipid Profile
| Test | Result | Reference interval | Unit |
|---|---:|---:|---|
| Total cholesterol | 185 | Desirable: <200 | mg/dL |
| LDL cholesterol | 92 | Optimal: <100 | mg/dL |
| HDL cholesterol | 52 | Desirable: ≥50 (women) | mg/dL |
| Triglycerides | 120 | <150 | mg/dL |

### 4. Liver Function Test (LFT)
| Test | Result | Reference interval | Unit |
|---|---:|---:|---|
| ALT (SGPT) | 32 | 7–35 | U/L |
| AST (SGOT) | 29 | 8–33 | U/L |
| Alkaline phosphatase | 82 | 44–147 | U/L |
| Total bilirubin | 0.8 | 0.1–1.2 | mg/dL |
| Albumin | 4.2 | 3.5–5.0 | g/dL |

### 5. Kidney Function Test (KFT)
| Test | Result | Reference interval | Unit |
|---|---:|---:|---|
| Creatinine | 0.9 | 0.6–1.1 | mg/dL |
| Blood urea nitrogen (BUN) | 14 | 7–20 | mg/dL |
| Estimated GFR | 98 | ≥90 | mL/min/1.73m² |

### 6. Thyroid Profile
| Test | Result | Reference interval | Unit |
|---|---:|---:|---|
| TSH | 2.8 | 0.4–4.0 | mIU/L |

### 7. Vitamin Profile — Main Deficiency Finding
| Test | Result | Reference interval | Unit |
|---|---:|---:|---|
| **25-OH Vitamin D** | **9** | **30–100** | **ng/mL** |
| Vitamin B12 | 420 | 200–900 | pg/mL |
`;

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
  const [showApiKeyBox, setShowApiKeyBox] = useState<boolean>(false);
  const [apiKeyInput, setApiKeyInput] = useState<string>("");
  const [connectedProvider, setConnectedProvider] = useState<"gemini" | "groq" | null>(null);

  useEffect(() => {
    const existing = getStoredAiKey();
    if (existing) {
      setApiKeyInput(existing);
      setConnectedProvider(existing.startsWith("gsk_") ? "groq" : "gemini");
    }
  }, []);

  const handleSaveApiKey = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = apiKeyInput.trim();
    if (!cleaned) {
      clearStoredAiKey();
      setConnectedProvider(null);
      setShowApiKeyBox(false);
      return;
    }
    if (cleaned.length < 12) {
      setValidationError("Please enter a valid Gemini (AIza...) or Groq (gsk_...) API key.");
      return;
    }
    setStoredAiKey(cleaned);
    setConnectedProvider(cleaned.startsWith("gsk_") ? "groq" : "gemini");
    setValidationError(null);
    setShowApiKeyBox(false);
  };

  const handleClearApiKey = () => {
    clearStoredAiKey();
    setApiKeyInput("");
    setConnectedProvider(null);
  };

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

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowApiKeyBox(!showApiKeyBox)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              connectedProvider
                ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                : "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
            }`}
            title="Connect your Google Gemini (AIza...) or Groq (gsk_...) API key"
          >
            {connectedProvider ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <KeyRound className="w-3.5 h-3.5 text-slate-600" />
            )}
            <span>
              {connectedProvider === "gemini"
                ? "Gemini Key Connected"
                : connectedProvider === "groq"
                ? "Groq Key Connected"
                : "Connect AI Key"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRawText(DEMO_LAB_REPORT);
              setShowRawTextInput(true);
              setConsentChecked(true);
              setValidationError(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold border border-teal-200 transition-colors shadow-2xs cursor-pointer"
            title="Load the 22-biomarker lab report (Alex Morgan) including Vitamin D deficiency"
          >
            <Sparkles className="w-3.5 h-3.5 text-teal-600" />
            <span>Load Demo Report (22 Tests)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowRawTextInput(!showRawTextInput);
              setValidationError(null);
            }}
            className="text-xs font-semibold text-teal-700 hover:text-teal-800 self-start sm:self-auto py-1.5 px-2"
          >
            {showRawTextInput ? "Use File Upload Instead" : "Or Paste Lab Text Directly"}
          </button>
        </div>
      </div>

      {/* Collapsible API Key Connector */}
      {showApiKeyBox && (
        <form
          onSubmit={handleSaveApiKey}
          className="p-4 rounded-2xl bg-slate-900 text-white space-y-3 animate-in fade-in duration-150"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-teal-300 flex items-center space-x-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                <span>Connect Google Gemini or Groq API Key</span>
              </h4>
              <p className="text-[11px] text-slate-300 mt-0.5">
                Paste a Google Gemini key (<code className="text-teal-300">AIza...</code> for direct image/PDF &amp; text reading) or Groq key (<code className="text-teal-300">gsk_...</code> for text reports). Saved locally in your browser.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="Paste AIza... (Gemini) or gsk_... (Groq) API key"
              className="flex-1 px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white placeholder:text-slate-400 focus:ring-2 focus:ring-teal-500 focus:outline-none"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs transition-colors"
              >
                Save &amp; Connect
              </button>
              {connectedProvider && (
                <button
                  type="button"
                  onClick={handleClearApiKey}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-900/60 text-rose-300 text-xs font-bold border border-slate-700 flex items-center space-x-1"
                  title="Remove saved API key"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>
        </form>
      )}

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
