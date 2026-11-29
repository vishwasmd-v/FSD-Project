import { NextResponse } from "next/server";
import { Biomarker, NutritionalInsight, ReportAnalysisResult } from "@/types";

const MANDATORY_DISCLAIMER =
  "MediWise is an AI-powered educational healthcare assistant and does not provide formal medical diagnosis or treatment prescriptions. Laboratory values must always be evaluated by a qualified healthcare professional.";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { reportText, fileName = "Pasted_Lab_Report.txt", userConsent } = body;

    if (!userConsent) {
      return NextResponse.json(
        { success: false, message: "Patient consent is required before analyzing medical report text." },
        { status: 400 }
      );
    }

    if (!reportText || typeof reportText !== "string" || reportText.trim().length < 5) {
      return NextResponse.json(
        { success: false, message: "Unable to read this report. Please provide legible laboratory text or upload a clearer document." },
        { status: 400 }
      );
    }

    const lines = reportText.split("\n").map((l) => l.trim()).filter(Boolean);
    const matchers = [
      {
        name: "Hemoglobin (Hb)",
        category: "Complete Blood Count",
        regex: /(?:hemoglobin|hb|hgb)[\s:=]+([0-9]+\.?[0-9]*)\s*(g\/dl|g\/l)?/i,
        defaultUnit: "g/dL",
        explanation: "Hemoglobin is the protein in red blood cells that carries oxygen throughout your body.",
      },
      {
        name: "Fasting Blood Glucose",
        category: "Metabolic & Glucose",
        regex: /(?:fasting blood sugar|fasting glucose|fbs|glucose[\s,-]*fasting)[\s:=]+([0-9]+\.?[0-9]*)\s*(mg\/dl|mmol\/l)?/i,
        defaultUnit: "mg/dL",
        explanation: "Measures blood sugar concentration after fasting.",
      },
      {
        name: "HbA1c (Glycated Hemoglobin)",
        category: "Metabolic & Glucose",
        regex: /(?:hba1c|glycated hemoglobin)[\s:=]+([0-9]+\.?[0-9]*)\s*(%)?/i,
        defaultUnit: "%",
        explanation: "Reflects average blood sugar over the past 2 to 3 months.",
      },
      {
        name: "25-Hydroxy Vitamin D3",
        category: "Vitamins & Minerals",
        regex: /(?:25[\s-]*hydroxy[\s-]*vitamin[\s-]*d3?|vitamin[\s-]*d3?)[\s:=]+([0-9]+\.?[0-9]*)\s*(ng\/ml|nmol\/l)?/i,
        defaultUnit: "ng/mL",
        explanation: "Measures Vitamin D levels important for bone health.",
      },
      {
        name: "Vitamin B12",
        category: "Vitamins & Minerals",
        regex: /(?:vitamin[\s-]*b12|cobalamin)[\s:=]+([0-9]+\.?[0-9]*)\s*(pg\/ml)?/i,
        defaultUnit: "pg/mL",
        explanation: "Measures Vitamin B12 essential for nerve and blood cell function.",
      },
      {
        name: "Total Cholesterol",
        category: "Lipid Profile",
        regex: /(?:total cholesterol|cholesterol[\s,-]*total)[\s:=]+([0-9]+\.?[0-9]*)\s*(mg\/dl)?/i,
        defaultUnit: "mg/dL",
        explanation: "Measures total cholesterol circulating in blood.",
      },
      {
        name: "Serum Creatinine",
        category: "Kidney Function",
        regex: /(?:serum creatinine|creatinine)[\s:=]+([0-9]+\.?[0-9]*)\s*(mg\/dl)?/i,
        defaultUnit: "mg/dL",
        explanation: "Measures a waste byproduct filtered by the kidneys.",
      },
    ];

    const rangeRegex = /(?:ref(?:erence)?[\s:]*|normal[\s:]*)?\(?([0-9]+\.?[0-9]*)\s*(?:-|to|–)\s*([0-9]+\.?[0-9]*)\)?/i;
    const detectedBiomarkers: Biomarker[] = [];
    const nutritionalInsights: NutritionalInsight[] = [];

    for (const def of matchers) {
      for (const line of lines) {
        const match = line.match(def.regex);
        if (match && match[1] && !detectedBiomarkers.some((b) => b.name === def.name)) {
          const numVal = parseFloat(match[1]);
          const unit = match[2] || def.defaultUnit;
          const remainder = line.slice((match.index || 0) + match[0].length);
          const rangeMatch = remainder.match(rangeRegex);

          let normalRange = "Not stated in report";
          let status: Biomarker["status"] = "Not Determined";
          let clinicalSignificance =
            "Reference range was not printed on this line; cannot determine if outside normal interval without lab range.";

          if (rangeMatch && rangeMatch[1] && rangeMatch[2]) {
            const minRef = parseFloat(rangeMatch[1]);
            const maxRef = parseFloat(rangeMatch[2]);
            if (!isNaN(minRef) && !isNaN(maxRef) && maxRef > minRef && !isNaN(numVal)) {
              normalRange = `${rangeMatch[1]} - ${rangeMatch[2]}`;
              if (numVal < minRef) {
                status = numVal < minRef * 0.65 ? "Critical" : "Low";
                clinicalSignificance = `Measured value (${numVal} ${unit}) is below the stated reference range (${normalRange}).`;
              } else if (numVal > maxRef) {
                status = numVal > maxRef * 1.5 ? "Critical" : "High";
                clinicalSignificance = `Measured value (${numVal} ${unit}) is above the stated reference range (${normalRange}).`;
              } else {
                status = "Normal";
                clinicalSignificance = `Measured value (${numVal} ${unit}) is within the stated reference range (${normalRange}).`;
              }
            }
          }

          detectedBiomarkers.push({
            name: def.name,
            category: def.category,
            value: isNaN(numVal) ? match[1] : numVal,
            unit,
            normalRange,
            status,
            explanation: def.explanation,
            clinicalSignificance,
          });

          if (def.name.includes("Vitamin D") && (status === "Low" || status === "Critical")) {
            nutritionalInsights.push({
              nutrient: "Vitamin D3",
              status: status === "Critical" ? "Deficient" : "Borderline",
              deficiencyName: "Low Vitamin D3 (Below Stated Reference Range)",
              possibleCauses: ["Limited sunlight exposure", "Dietary insufficiency"],
              commonSymptoms: ["Fatigue", "Muscle or bone discomfort"],
              recommendedFoods: ["Fortified milk", "Egg yolks", "Sunlight-exposed mushrooms"],
              dietaryTips: "Discuss targeted Vitamin D supplementation with your doctor.",
            });
          }

          if (def.name.includes("Hemoglobin") && (status === "Low" || status === "Critical")) {
            nutritionalInsights.push({
              nutrient: "Iron / Hemoglobin",
              status: status === "Critical" ? "Deficient" : "Borderline",
              deficiencyName: "Low Hemoglobin (Below Stated Reference Range)",
              possibleCauses: ["Low dietary iron", "Absorption factors"],
              commonSymptoms: ["Fatigue", "Reduced stamina"],
              recommendedFoods: ["Spinach", "Lentils", "Pomegranate", "Citrus fruits"],
              dietaryTips: "Consult your physician before taking iron supplements.",
            });
          }
        }
      }
    }

    const normalCount = detectedBiomarkers.filter((b) => b.status === "Normal").length;
    const abnormalCount = detectedBiomarkers.filter(
      (b) => b.status === "Low" || b.status === "High" || b.status === "Critical"
    ).length;

    const result: ReportAnalysisResult = {
      id: `text-${Date.now()}`,
      fileName,
      fileSize: `${Buffer.byteLength(reportText, "utf8")} B`,
      uploadDate: new Date().toISOString().split("T")[0],
      patientName: "Submitted Lab Text",
      reportType: "Text-Extracted Report",
      overallHealthSummary:
        detectedBiomarkers.length > 0
          ? `Extracted ${detectedBiomarkers.length} parameter(s) from submitted text. Gemini AI is unavailable in client text mode; only explicit values and stated ranges are shown.`
          : "No standard numeric biomarker patterns matched the submitted text. Please review with your physician or upload the original PDF/image report after signing in.",
      riskAssessment: abnormalCount > 2 ? "High Risk Attention Needed" : abnormalCount > 0 ? "Moderate Risk" : "Low Risk",
      normalCount,
      abnormalCount,
      biomarkers: detectedBiomarkers,
      nutritionalInsights,
      recommendedSpecialist: "General Physician",
      suggestedQuestionsForDoctor: [
        "Can you review these laboratory values alongside my complete clinical history?",
      ],
      actionableFollowUps: [
        "Share your complete laboratory printout with a qualified doctor.",
      ],
      medicalDisclaimer: MANDATORY_DISCLAIMER,
      aiAvailable: false,
      aiStatusMessage: "AI interpretation unavailable in local text mode. Showing strictly matched parameters without inventing values.",
      extracted_text_preview: reportText.slice(0, 600),
    };

    return NextResponse.json({ success: true, report: result });
  } catch (_) {
    return NextResponse.json(
      { success: false, message: "Failed to process report text." },
      { status: 400 }
    );
  }
}
