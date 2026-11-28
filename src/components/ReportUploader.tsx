"use client";

import React, { useState } from "react";
import { UploadCloud, FileText, CheckCircle2, Sparkles, AlertCircle, RefreshCw } from "lucide-react";

interface ReportUploaderProps {
  onAnalyze: (payload: { sampleId?: string; reportText?: string; fileName?: string; file?: File }) => void;
  isAnalyzing: boolean;
}

export default function ReportUploader({ onAnalyze, isAnalyzing }: ReportUploaderProps) {
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState<string>("");
  const [showRawTextInput, setShowRawTextInput] = useState<boolean>(false);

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
    if (e.target.files && e.target.files[0]) {
      handleFileSelected(e.target.files[0]);
    }
  };

  const handleFileSelected = (file: File) => {
    setSelectedFile(file);
    onAnalyze({
      file,
      fileName: file.name,
      reportText: `Document: ${file.name} selected for automated OCR and AI clinical analysis.`,
    });
  };

  const handleSampleClick = (sampleId: string) => {
    onAnalyze({ sampleId });
  };

  const handleRawTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim()) return;
    onAnalyze({
      reportText: rawText,
      fileName: "Pasted_Clinical_Report.txt",
    });
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
            <Sparkles className="w-5 h-5 text-teal-600" />
            <span>Upload Medical Document or Lab Report</span>
          </h3>
          <p className="text-xs text-slate-500">
            Supports PDF, JPG, PNG blood tests, thyroid reports, lipid panels, and discharge summaries.
          </p>
        </div>

        <button
          onClick={() => setShowRawTextInput(!showRawTextInput)}
          className="text-xs font-semibold text-teal-700 hover:text-teal-800 self-start sm:self-auto"
        >
          {showRawTextInput ? "Use File Upload Instead" : "Or Paste Test Values Directly"}
        </button>
      </div>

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
            accept=".pdf,.png,.jpg,.jpeg"
            onChange={handleFileChange}
            id="file-upload-input"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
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
                {isAnalyzing ? "Processing & running OCR biomarker extraction..." : "Click to upload or drag & drop report here"}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                PDF, JPG or PNG (Max 10 MB). 100% private & client-analyzed.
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
            placeholder="Paste your lab values here. Example: Hemoglobin 10.8 g/dL, Vitamin D 14 ng/mL, Fasting Blood Sugar 155 mg/dL, HbA1c 7.6 %, LDL Cholesterol 145 mg/dL..."
            className="w-full p-4 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 text-sm focus:ring-2 focus:ring-teal-500"
          />
          <button
            type="submit"
            disabled={isAnalyzing || !rawText.trim()}
            className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-xs disabled:opacity-50"
          >
            {isAnalyzing ? "Analyzing Text..." : "Extract & Explain Biomarkers"}
          </button>
        </form>
      )}

      {/* One-Click Pre-loaded Clinical Samples */}
      <div className="pt-2 border-t border-slate-100">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2.5">
          🚀 Instant Demo: Try Pre-Analyzed Real Lab Reports
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleSampleClick("rep-001")}
            disabled={isAnalyzing}
            className="p-3.5 rounded-2xl border border-slate-200 bg-white hover:bg-teal-50/50 hover:border-teal-300 text-left transition-all flex items-start space-x-3 group"
          >
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-slate-900 group-hover:text-teal-700">
                  Sample 1: Vitamin D & Anemia Screen
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Low Hemoglobin (10.2), Severe Vitamin D3 (11.8), Low B12
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSampleClick("rep-002")}
            disabled={isAnalyzing}
            className="p-3.5 rounded-2xl border border-slate-200 bg-white hover:bg-teal-50/50 hover:border-teal-300 text-left transition-all flex items-start space-x-3 group"
          >
            <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-800 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-slate-900 group-hover:text-teal-700">
                  Sample 2: Diabetic & Lipid Risk Profile
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                HbA1c 7.6%, High Fasting Glucose (148), High LDL (142)
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
