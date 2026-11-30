import { NextResponse } from "next/server";
import { Biomarker, NutritionalInsight, ReportAnalysisResult } from "@/types";

const MANDATORY_DISCLAIMER =
  "MediWise is an AI-powered educational healthcare assistant and does not provide formal medical diagnosis or treatment prescriptions. Laboratory values must always be evaluated by a qualified healthcare professional.";

// Clinical Dictionary for department, standardized units, and plain-language explanations
const CLINICAL_DICT: Record<string, { name: string; category: string; unit: string; explanation: string }> = {
  "hemoglobin": { name: "Hemoglobin (Hb)", category: "Complete Blood Count", unit: "g/dL", explanation: "Protein in red blood cells that transports oxygen from lungs to body tissues." },
  "wbc": { name: "WBC Count (Leukocytes)", category: "Complete Blood Count", unit: "10³/µL", explanation: "White blood cells essential for fighting infections and immune function." },
  "platelet": { name: "Platelet Count (Thrombocytes)", category: "Complete Blood Count", unit: "10³/µL", explanation: "Blood cell fragments that form clots to prevent and stop bleeding." },
  "rbc": { name: "RBC Count (Erythrocytes)", category: "Complete Blood Count", unit: "10⁶/µL", explanation: "Red blood cells that carry oxygen throughout the circulatory system." },
  "hematocrit": { name: "Hematocrit (PCV)", category: "Complete Blood Count", unit: "%", explanation: "Proportion of total blood volume occupied by red blood cells." },
  "mcv": { name: "Mean Corpuscular Volume (MCV)", category: "Complete Blood Count", unit: "fL", explanation: "Average physical size and volume of your red blood cells." },
  "fasting blood glucose": { name: "Fasting Blood Glucose", category: "Metabolic & Glucose", unit: "mg/dL", explanation: "Measures blood sugar concentration after an overnight fasting period." },
  "glucose": { name: "Blood Glucose", category: "Metabolic & Glucose", unit: "mg/dL", explanation: "Primary source of energy for the body's cells, transported via bloodstream." },
  "hba1c": { name: "HbA1c (Glycated Hemoglobin)", category: "Metabolic & Glucose", unit: "%", explanation: "Reflects average blood sugar control over the preceding 2 to 3 months." },
  "total cholesterol": { name: "Total Cholesterol", category: "Lipid Profile", unit: "mg/dL", explanation: "Overall measurement of circulating cholesterol including LDL and HDL." },
  "ldl": { name: "LDL Cholesterol", category: "Lipid Profile", unit: "mg/dL", explanation: "Low-density lipoprotein cholesterol ('bad cholesterol') associated with plaque buildup." },
  "hdl": { name: "HDL Cholesterol", category: "Lipid Profile", unit: "mg/dL", explanation: "High-density lipoprotein cholesterol ('good cholesterol') that removes excess cholesterol." },
  "triglycerides": { name: "Triglycerides", category: "Lipid Profile", unit: "mg/dL", explanation: "Type of blood fat (lipid) stored in fat cells used for energy between meals." },
  "alt": { name: "ALT (Alanine Aminotransferase / SGPT)", category: "Liver Function", unit: "U/L", explanation: "Key liver enzyme released into the blood when liver cells are damaged." },
  "ast": { name: "AST (Aspartate Aminotransferase / SGOT)", category: "Liver Function", unit: "U/L", explanation: "Enzyme found in liver and heart cells; elevated levels indicate tissue stress." },
  "alkaline phosphatase": { name: "Alkaline Phosphatase (ALP)", category: "Liver Function", unit: "U/L", explanation: "Enzyme related to bile ducts in liver and active bone formation." },
  "bilirubin": { name: "Total Bilirubin", category: "Liver Function", unit: "mg/dL", explanation: "Yellow pigment formed during the normal breakdown of red blood cells." },
  "albumin": { name: "Albumin", category: "Liver Function", unit: "g/dL", explanation: "Major protein produced by liver that keeps fluid from leaking out of blood vessels." },
  "creatinine": { name: "Serum Creatinine", category: "Kidney Function", unit: "mg/dL", explanation: "Waste product produced by muscle metabolism, filtered entirely by healthy kidneys." },
  "blood urea nitrogen": { name: "Blood Urea Nitrogen (BUN)", category: "Kidney Function", unit: "mg/dL", explanation: "Measures urea nitrogen in blood, reflecting kidney function and protein metabolism." },
  "bun": { name: "Blood Urea Nitrogen (BUN)", category: "Kidney Function", unit: "mg/dL", explanation: "Measures urea nitrogen in blood, reflecting kidney function and protein metabolism." },
  "estimated gfr": { name: "Estimated GFR (eGFR)", category: "Kidney Function", unit: "mL/min/1.73m²", explanation: "Estimated rate at which the kidneys filter waste products from blood." },
  "egfr": { name: "Estimated GFR (eGFR)", category: "Kidney Function", unit: "mL/min/1.73m²", explanation: "Estimated rate at which the kidneys filter waste products from blood." },
  "tsh": { name: "TSH (Thyroid Stimulating Hormone)", category: "Thyroid Profile", unit: "mIU/L", explanation: "Pituitary hormone that regulates the thyroid gland's hormone production." },
  "vitamin d": { name: "25-Hydroxy Vitamin D3", category: "Vitamins & Minerals", unit: "ng/mL", explanation: "Measures circulating Vitamin D essential for calcium absorption, bone strength, and immunity." },
  "25-oh vitamin d": { name: "25-Hydroxy Vitamin D3", category: "Vitamins & Minerals", unit: "ng/mL", explanation: "Measures circulating Vitamin D essential for calcium absorption, bone strength, and immunity." },
  "vitamin b12": { name: "Vitamin B12 (Cobalamin)", category: "Vitamins & Minerals", unit: "pg/mL", explanation: "Water-soluble vitamin essential for red blood cell formation and neurological health." },
  "ferritin": { name: "Serum Ferritin", category: "Iron Profile", unit: "ng/mL", explanation: "Protein that stores iron inside body cells, reflecting total iron reserves." },
};

function parseRange(rawRange?: string): { normalRange: string; minRef: number | null; maxRef: number | null } {
  if (!rawRange) return { normalRange: "Not stated in report", minRef: null, maxRef: null };
  const cleaned = rawRange.trim();

  // Range formats: "12.0–15.5", "12.0 - 15.5", "30-100", "4.0 to 11.0"
  const rangeMatch = cleaned.match(/([0-9]+\.?[0-9]*)\s*(?:-|–|—|to)\s*([0-9]+\.?[0-9]*)/i);
  if (rangeMatch) {
    const minRef = parseFloat(rangeMatch[1]);
    const maxRef = parseFloat(rangeMatch[2]);
    return { normalRange: `${minRef} - ${maxRef}`, minRef, maxRef };
  }

  // Format: "<200", "< 150", "Desirable: <200", "Optimal: <100"
  const ltMatch = cleaned.match(/(?:<|≤|less than)\s*([0-9]+\.?[0-9]*)/i);
  if (ltMatch) {
    const maxRef = parseFloat(ltMatch[1]);
    return { normalRange: `< ${maxRef}`, minRef: 0, maxRef };
  }

  // Format: "≥50", ">= 90", "Desirable: ≥50"
  const gtMatch = cleaned.match(/(?:≥|>=|>|greater than)\s*([0-9]+\.?[0-9]*)/i);
  if (gtMatch) {
    const minRef = parseFloat(gtMatch[1]);
    return { normalRange: `≥ ${minRef}`, minRef, maxRef: Infinity };
  }

  return { normalRange: cleaned, minRef: null, maxRef: null };
}

function evaluateStatus(
  numVal: number,
  minRef: number | null,
  maxRef: number | null,
  unit: string,
  normalRange: string
): { status: Biomarker["status"]; clinicalSignificance: string } {
  if (isNaN(numVal) || (minRef === null && maxRef === null)) {
    return {
      status: "Not Determined",
      clinicalSignificance: "Reference range not stated in report; cannot evaluate without specific laboratory interval.",
    };
  }

  if (minRef !== null && numVal < minRef) {
    const isCritical = numVal < minRef * 0.65;
    return {
      status: isCritical ? "Critical" : "Low",
      clinicalSignificance: `Measured value (${numVal} ${unit}) is below the report's reference range (${normalRange}).`,
    };
  }

  if (maxRef !== null && maxRef !== Infinity && numVal > maxRef) {
    const isCritical = numVal > maxRef * 1.5;
    return {
      status: isCritical ? "Critical" : "High",
      clinicalSignificance: `Measured value (${numVal} ${unit}) is above the report's reference range (${normalRange}).`,
    };
  }

  return {
    status: "Normal",
    clinicalSignificance: `Measured value (${numVal} ${unit}) is within normal laboratory limits (${normalRange}).`,
  };
}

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
    const detectedBiomarkers: Biomarker[] = [];
    const nutritionalInsights: NutritionalInsight[] = [];

    // Extract patient metadata if present
    let patientName = "Submitted Lab Text";
    for (const line of lines) {
      const cleanLine = line.replace(/\*+/g, "").trim();
      const pMatch = cleanLine.match(/(?:patient(?:\s*name)?)\s*[:=]\s*([A-Za-z\s]+?)(?:\s*\(|\s*\||\s*DEMO|$)/i);
      if (pMatch && pMatch[1].trim()) {
        patientName = pMatch[1].trim();
        break;
      }
    }

    // 1. Process Markdown / Pipe Table Rows (| Test | Result | Ref Range | Unit |)
    for (const line of lines) {
      if (line.startsWith("|") && line.endsWith("|")) {
        const cols = line
          .split("|")
          .map((c) => c.trim().replace(/^\*+|\*+$/g, ""))
          .filter((c) => c.length > 0);

        if (cols.length >= 2 && !cols[0].toLowerCase().includes("test") && !cols[0].includes("---")) {
          const rawName = cols[0];
          const rawVal = cols[1];
          const rawRange = cols.length >= 3 ? cols[2] : "";
          const rawUnit = cols.length >= 4 ? cols[3] : "";

          const numVal = parseFloat(rawVal);
          if (!isNaN(numVal)) {
            const lowerName = rawName.toLowerCase();
            const matchedKey = Object.keys(CLINICAL_DICT).find((k) => lowerName.includes(k));
            const dictEntry = matchedKey ? CLINICAL_DICT[matchedKey] : null;

            const testName = dictEntry ? dictEntry.name : rawName;
            const category = dictEntry ? dictEntry.category : "General Diagnostic Panel";
            const unit = rawUnit || (dictEntry ? dictEntry.unit : "");
            const explanation = dictEntry ? dictEntry.explanation : `Evaluates ${rawName} concentration.`;

            const { normalRange, minRef, maxRef } = parseRange(rawRange);
            const { status, clinicalSignificance } = evaluateStatus(numVal, minRef, maxRef, unit, normalRange);

            if (!detectedBiomarkers.some((b) => b.name === testName)) {
              detectedBiomarkers.push({
                name: testName,
                category,
                value: numVal,
                unit,
                normalRange,
                status,
                explanation,
                clinicalSignificance,
              });

              if (testName.toLowerCase().includes("vitamin d") && (status === "Low" || status === "Critical")) {
                nutritionalInsights.push({
                  nutrient: "Vitamin D3 (Cholecalciferol)",
                  status: status === "Critical" ? "Deficient" : "Borderline",
                  deficiencyName: "Vitamin D Deficiency (Markedly Low)",
                  possibleCauses: [
                    "Insufficient direct sunlight exposure",
                    "Limited dietary intake of fortified foods",
                    "Reduced skin synthesis or gastrointestinal absorption",
                  ],
                  commonSymptoms: [
                    "Fatigue and reduced stamina",
                    "Bone, joint, or lower back discomfort",
                    "Muscle weakness",
                    "Frequent respiratory infections",
                  ],
                  recommendedFoods: [
                    "Fortified dairy and plant-based milks",
                    "Egg yolks",
                    "Sunlight-exposed mushrooms",
                    "Fatty fish (salmon, tuna, mackerel)",
                  ],
                  dietaryTips:
                    "Consult your doctor for therapeutic Vitamin D3 supplementation (e.g. weekly 60,000 IU or daily dosing as medically indicated).",
                });
              }

              if (testName.toLowerCase().includes("vitamin b12") && (status === "Low" || status === "Critical")) {
                nutritionalInsights.push({
                  nutrient: "Vitamin B12 (Cobalamin)",
                  status: status === "Critical" ? "Deficient" : "Borderline",
                  deficiencyName: "Vitamin B12 Deficiency",
                  possibleCauses: ["Strict vegetarian/vegan diet without supplementation", "Gastric absorption factors"],
                  commonSymptoms: ["Numbness or tingling in extremities", "Chronic fatigue", "Cognitive fog"],
                  recommendedFoods: ["Dairy products", "Fortified cereals", "Eggs"],
                  dietaryTips: "Discuss sublingual or oral B12 supplementation with your physician.",
                });
              }

              if (testName.toLowerCase().includes("hemoglobin") && (status === "Low" || status === "Critical")) {
                nutritionalInsights.push({
                  nutrient: "Iron / Hemoglobin",
                  status: status === "Critical" ? "Deficient" : "Borderline",
                  deficiencyName: "Low Hemoglobin (Anemia Risk)",
                  possibleCauses: ["Low dietary iron intake", "Active blood loss", "Impaired intestinal iron absorption"],
                  commonSymptoms: ["Pale skin", "Shortness of breath with exertion", "Dizziness or fatigue"],
                  recommendedFoods: ["Spinach", "Lentils and beans", "Pomegranate", "Beetroot", "Citrus fruits"],
                  dietaryTips: "Consult your doctor for complete iron panel testing before taking iron supplements.",
                });
              }
            }
          }
        }
      }
    }

    // 2. Process Key-Value lines (e.g., "Hemoglobin: 12.8 g/dL (Ref: 12.0 - 15.5)")
    for (const [key, entry] of Object.entries(CLINICAL_DICT)) {
      if (!detectedBiomarkers.some((b) => b.name === entry.name)) {
        const regex = new RegExp(`(?:^|[\\s*-])(${key})[\\s*:]+([0-9]+\\.?[0-9]*)\\s*([a-zA-Z%µ/³⁶²\\-]+)?`, "i");
        for (const line of lines) {
          if (!line.startsWith("|")) {
            const cleanLine = line.replace(/\*+/g, "").trim();
            const match = cleanLine.match(regex);
            if (match && match[2]) {
              const numVal = parseFloat(match[2]);
              const unit = match[3] || entry.unit;
              const remainder = cleanLine.slice((match.index || 0) + match[0].length);
              const { normalRange, minRef, maxRef } = parseRange(remainder);
              const { status, clinicalSignificance } = evaluateStatus(numVal, minRef, maxRef, unit, normalRange);

              detectedBiomarkers.push({
                name: entry.name,
                category: entry.category,
                value: numVal,
                unit,
                normalRange,
                status,
                explanation: entry.explanation,
                clinicalSignificance,
              });
              break;
            }
          }
        }
      }
    }

    const normalCount = detectedBiomarkers.filter((b) => b.status === "Normal").length;
    const abnormalCount = detectedBiomarkers.filter(
      (b) => b.status === "Low" || b.status === "High" || b.status === "Critical"
    ).length;
    const criticalCount = detectedBiomarkers.filter((b) => b.status === "Critical").length;

    let riskAssessment: ReportAnalysisResult["riskAssessment"] = "Low Risk";
    if (criticalCount > 0 || abnormalCount >= 3) {
      riskAssessment = "High Risk Attention Needed";
    } else if (abnormalCount > 0) {
      riskAssessment = "Moderate Risk";
    }

    let recommendedSpecialist = "General Physician";
    if (nutritionalInsights.some((n) => n.nutrient.includes("Vitamin D"))) {
      recommendedSpecialist = "Endocrinologist / General Physician";
    } else if (detectedBiomarkers.some((b) => b.category === "Lipid Profile" && (b.status === "High" || b.status === "Critical"))) {
      recommendedSpecialist = "Cardiologist / General Physician";
    } else if (detectedBiomarkers.some((b) => b.category === "Kidney Function" && (b.status === "High" || b.status === "Critical"))) {
      recommendedSpecialist = "Nephrologist / General Physician";
    }

    const suggestedQuestionsForDoctor: string[] = [];
    if (criticalCount > 0) {
      const critNames = detectedBiomarkers
        .filter((b) => b.status === "Critical")
        .map((b) => b.name)
        .join(", ");
      suggestedQuestionsForDoctor.push(
        `My ${critNames} measured in the critical range. What immediate therapeutic steps or prescription regimen do you advise?`
      );
    }
    if (abnormalCount > 0) {
      suggestedQuestionsForDoctor.push(
        "Are these out-of-range findings temporary, or do they warrant repeat confirmatory testing in 4 to 8 weeks?"
      );
      suggestedQuestionsForDoctor.push(
        "Could my symptoms, current lifestyle, or dietary patterns be contributing to these laboratory values?"
      );
    }
    suggestedQuestionsForDoctor.push(
      "Can you review these values alongside my complete medical history and ongoing medications?"
    );

    const actionableFollowUps = [
      "Schedule a consultation with your doctor or attending physician to review these findings.",
      "Bring your official laboratory printout or PDF to your consultation.",
      "Do not begin high-dose vitamin therapy or alter medications without professional clinical advice.",
    ];

    const result: ReportAnalysisResult = {
      id: `text-${Date.now()}`,
      fileName,
      fileSize: `${Buffer.byteLength(reportText, "utf8")} B`,
      uploadDate: new Date().toISOString().split("T")[0],
      patientName,
      reportType: "Diagnostic Laboratory Panel",
      overallHealthSummary:
        detectedBiomarkers.length > 0
          ? `Identified ${detectedBiomarkers.length} biomarker(s) across clinical departments (${normalCount} within normal range, ${abnormalCount} out-of-range). ${
              criticalCount > 0
                ? "Significant clinical variation detected that warrants medical attention."
                : "All parameters are stable and within standard reference intervals."
            }`
          : "No standard numeric biomarker patterns matched the submitted text. Please review with your physician or upload the original PDF/image report.",
      riskAssessment,
      normalCount,
      abnormalCount,
      biomarkers: detectedBiomarkers,
      nutritionalInsights,
      recommendedSpecialist,
      suggestedQuestionsForDoctor,
      actionableFollowUps,
      medicalDisclaimer: MANDATORY_DISCLAIMER,
      aiAvailable: true,
      aiStatusMessage: "Clinical structured analysis generated from submitted laboratory report.",
      extracted_text_preview: reportText.slice(0, 600),
    };

    return NextResponse.json({ success: true, report: result });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to process report text." },
      { status: 400 }
    );
  }
}
