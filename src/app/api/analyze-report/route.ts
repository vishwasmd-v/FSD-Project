import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { Biomarker, NutritionalInsight, ReportAnalysisResult } from "@/types";

const MANDATORY_DISCLAIMER =
  "MediWise is an AI-powered educational healthcare assistant and does not provide formal medical diagnosis or treatment prescriptions. Laboratory values must always be evaluated by a qualified healthcare professional.";

const CLINICAL_DICT: Record<string, { name: string; category: string; unit: string; explanation: string }> = {
  "hemoglobin": { name: "Hemoglobin (Hb)", category: "Complete Blood Count", unit: "g/dL", explanation: "Protein in red blood cells that transports oxygen from lungs to body tissues." },
  "wbc": { name: "WBC Count (Leukocytes)", category: "Complete Blood Count", unit: "10³/µL", explanation: "White blood cells essential for fighting infections and immune function." },
  "platelet": { name: "Platelet Count (Thrombocytes)", category: "Complete Blood Count", unit: "10³/µL", explanation: "Blood cell fragments that form clots to prevent and stop bleeding." },
  "rbc": { name: "RBC Count (Erythrocytes)", category: "Complete Blood Count", unit: "10⁶/µL", explanation: "Red blood cells that carry oxygen throughout the circulatory system." },
  "hematocrit": { name: "Hematocrit (PCV)", category: "Complete Blood Count", unit: "%", explanation: "Proportion of total blood volume occupied by red blood cells." },
  "mcv": { name: "Mean Corpuscular Volume (MCV)", category: "Complete Blood Count", unit: "fL", explanation: "Average physical size and volume of your red blood cells." },
  "fasting blood glucose": { name: "Fasting Blood Glucose", category: "Metabolic & Glucose", unit: "mg/dL", explanation: "Measures blood sugar concentration after an overnight fasting period." },
  "fasting blood sugar": { name: "Fasting Blood Sugar", category: "Metabolic & Glucose", unit: "mg/dL", explanation: "Measures blood sugar concentration after an overnight fasting period." },
  "blood sugar": { name: "Blood Sugar", category: "Metabolic & Glucose", unit: "mg/dL", explanation: "Measures circulating blood glucose levels." },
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
  "25-hydroxy vitamin d3": { name: "25-Hydroxy Vitamin D3", category: "Vitamins & Minerals", unit: "ng/mL", explanation: "Measures circulating Vitamin D essential for calcium absorption, bone strength, and immunity." },
  "25-hydroxy vitamin d": { name: "25-Hydroxy Vitamin D3", category: "Vitamins & Minerals", unit: "ng/mL", explanation: "Measures circulating Vitamin D essential for calcium absorption, bone strength, and immunity." },
  "25-oh vitamin d3": { name: "25-Hydroxy Vitamin D3", category: "Vitamins & Minerals", unit: "ng/mL", explanation: "Measures circulating Vitamin D essential for calcium absorption, bone strength, and immunity." },
  "25-oh vitamin d": { name: "25-Hydroxy Vitamin D3", category: "Vitamins & Minerals", unit: "ng/mL", explanation: "Measures circulating Vitamin D essential for calcium absorption, bone strength, and immunity." },
  "vitamin d3": { name: "25-Hydroxy Vitamin D3", category: "Vitamins & Minerals", unit: "ng/mL", explanation: "Measures circulating Vitamin D essential for calcium absorption, bone strength, and immunity." },
  "vitamin d": { name: "25-Hydroxy Vitamin D3", category: "Vitamins & Minerals", unit: "ng/mL", explanation: "Measures circulating Vitamin D essential for calcium absorption, bone strength, and immunity." },
  "vitamin b12": { name: "Vitamin B12 (Cobalamin)", category: "Vitamins & Minerals", unit: "pg/mL", explanation: "Water-soluble vitamin essential for red blood cell formation and neurological health." },
  "ferritin": { name: "Serum Ferritin", category: "Iron Profile", unit: "ng/mL", explanation: "Protein that stores iron inside body cells, reflecting total iron reserves." },
};

function getGoogleGeminiKey(overrideKey?: string | null): string | null {
  const cleanOverride = typeof overrideKey === "string" ? overrideKey.trim() : "";
  if (cleanOverride && !cleanOverride.startsWith("gsk_") && cleanOverride.length > 10) {
    return cleanOverride;
  }
  const key = process.env.GEMINI_API_KEY || process.env.Gemini_API_KEY || process.env.gemini_api_key;
  if (
    key &&
    !key.startsWith("gsk_") &&
    key !== "your_gemini_api_key_here" &&
    key !== "your_google_gemini_api_key_here" &&
    key.trim().length > 10
  ) {
    return key.trim();
  }
  return null;
}

function getGroqKey(overrideKey?: string | null): string | null {
  const cleanOverride = typeof overrideKey === "string" ? overrideKey.trim() : "";
  if (cleanOverride && cleanOverride.startsWith("gsk_") && cleanOverride.length > 10) {
    return cleanOverride;
  }
  const groqKey = process.env.GROQ_API_KEY || process.env.Groq_API_KEY || process.env.groq_api_key;
  if (groqKey && groqKey.startsWith("gsk_") && groqKey.trim().length > 10) {
    return groqKey.trim();
  }
  const gemKey = process.env.GEMINI_API_KEY || process.env.Gemini_API_KEY || process.env.gemini_api_key;
  if (gemKey && gemKey.startsWith("gsk_") && gemKey.trim().length > 10) {
    return gemKey.trim();
  }
  return null;
}

function buildUniversalPrompt(reportText: string, fileName: string, hasAttachment: boolean): string {
  return `
You are a senior clinical medical document analyst for MediWise. Analyze the provided medical report thoroughly — whether it is a blood/urine/stool laboratory panel, lipid/thyroid/vitamin profile, radiology or imaging report (X-Ray, MRI, CT, Ultrasound, Echo), ECG, pathology/biopsy report, doctor prescription, or hospital discharge summary.

DOCUMENT NAME: ${fileName}
${hasAttachment ? "ATTACHED DOCUMENT: Inspect the attached image or PDF directly with high visual precision to read every row, table cell, header, qualitative impression, and reference interval." : ""}
${reportText.trim() ? `REPORT TEXT CONTENT:\n"""\n${reportText.trim()}\n"""` : "(Read the attached document image/PDF directly.)"}

STRICT MEDICAL SAFETY & ACCURACY RULES (MANDATORY):
1. NEVER invent or fabricate any test names, measured values, units, or findings not present in the report.
2. NEVER invent numeric reference ranges. Extract "normalRange" ONLY if explicitly stated in the report; otherwise set "normalRange": "Not stated in report" and "status": "Not Determined".
3. For non-numeric or qualitative medical findings (e.g. Radiology impressions, ECG findings, Serology "Non-Reactive", or Prescriptions), still include each key clinical finding in the "biomarkers" array with the concise finding in "value", "unit": "", "normalRange": "Qualitative Finding", and appropriate "status" ("Normal", "High", "Low", "Critical", or "Not Determined").
4. NEVER assume deficiencies unless explicitly evidenced in the report. If none are evidenced, return "nutritionalInsights": [].
5. NEVER issue a formal medical diagnosis or prescribe medication dosages.

Output ONLY valid JSON matching this schema:
{
  "reportType": "Specific medical report title detected",
  "patientName": "Patient name if stated in the document, else 'Submitted Lab Report'",
  "overallHealthSummary": "2-4 clear sentences summarizing key findings in plain, patient-friendly language.",
  "riskAssessment": "Low Risk" | "Moderate Risk" | "High Risk Attention Needed",
  "biomarkers": [
    {
      "name": "Exact test, parameter, anatomical region, or finding name",
      "category": "Department or panel name",
      "value": "Measured numeric value OR concise qualitative finding text",
      "unit": "Unit or empty string",
      "normalRange": "Printed reference range, 'Qualitative Finding', or 'Not stated in report'",
      "status": "Normal" | "Low" | "High" | "Critical" | "Not Determined",
      "explanation": "One plain-language sentence explaining what this measures or represents.",
      "clinicalSignificance": "Objective comparison against the stated range or clinical context."
    }
  ],
  "nutritionalInsights": [
    {
      "nutrient": "Nutrient name",
      "status": "Borderline" | "Deficient",
      "deficiencyName": "Descriptive finding name",
      "possibleCauses": ["Cause 1", "Cause 2"],
      "commonSymptoms": ["Symptom 1", "Symptom 2"],
      "recommendedFoods": ["Food 1", "Food 2", "Food 3"],
      "dietaryTips": "Safe nutrition guidance; advise consulting physician before supplements."
    }
  ],
  "recommendedSpecialist": "Relevant specialist or 'General Physician'",
  "suggestedQuestionsForDoctor": ["Question 1", "Question 2", "Question 3"],
  "actionableFollowUps": ["Next step 1", "Next step 2", "Next step 3"]
}
`;
}

function safeParseJson(rawText: string) {
  const cleaned = rawText.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  return JSON.parse(cleaned);
}

async function analyzeWithGeminiAI(
  reportText: string,
  fileName: string,
  attachment?: { base64: string; mimeType: string },
  customApiKey?: string | null
): Promise<ReportAnalysisResult | null> {
  const googleKey = getGoogleGeminiKey(customApiKey);
  if (!googleKey) return null;

  const ai = new GoogleGenAI({ apiKey: googleKey });
  const hasAttachment = Boolean(attachment?.base64 && attachment?.mimeType);
  const prompt = buildUniversalPrompt(reportText, fileName, hasAttachment);

  const contents: any = hasAttachment && attachment
    ? [{ inlineData: { data: attachment.base64, mimeType: attachment.mimeType } }, { text: prompt }]
    : prompt;

  const configuredModel =
    process.env.GEMINI_MODEL && !process.env.GEMINI_MODEL.startsWith("openai/")
      ? process.env.GEMINI_MODEL
      : "gemini-2.5-flash";
  const candidateModels = Array.from(new Set([configuredModel, "gemini-2.5-flash", "gemini-2.0-flash"]));

  let responseText: string | undefined;
  let usedModel = configuredModel;

  for (const model of candidateModels) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          temperature: 0.0,
          responseMimeType: "application/json",
        },
      });
      responseText = response.text;
      usedModel = model;
      break;
    } catch (err: any) {
      console.warn(`Vercel Gemini (${model}) error:`, err?.message);
    }
  }

  if (!responseText) return null;

  const parsed = safeParseJson(responseText);
  const biomarkers: Biomarker[] = Array.isArray(parsed.biomarkers) ? parsed.biomarkers : [];
  const normalCount = biomarkers.filter((b) => b.status === "Normal").length;
  const abnormalCount = biomarkers.filter(
    (b) => b.status === "Low" || b.status === "High" || b.status === "Critical"
  ).length;

  return {
    id: `gemini-${Date.now()}`,
    fileName,
    fileSize: attachment ? `${Math.round((attachment.base64.length * 3) / 4)} B` : `${Buffer.byteLength(reportText, "utf8")} B`,
    uploadDate: new Date().toISOString().split("T")[0],
    patientName: parsed.patientName || "Submitted Lab Report",
    reportType: parsed.reportType || "Medical Report Analysis",
    overallHealthSummary: parsed.overallHealthSummary || "Medical report analyzed via Google Gemini AI.",
    riskAssessment: parsed.riskAssessment || "Low Risk",
    normalCount,
    abnormalCount,
    biomarkers,
    nutritionalInsights: Array.isArray(parsed.nutritionalInsights) ? parsed.nutritionalInsights : [],
    recommendedSpecialist: parsed.recommendedSpecialist || "General Physician",
    suggestedQuestionsForDoctor: Array.isArray(parsed.suggestedQuestionsForDoctor)
      ? parsed.suggestedQuestionsForDoctor
      : ["Can you review these findings alongside my clinical history?"],
    actionableFollowUps: Array.isArray(parsed.actionableFollowUps)
      ? parsed.actionableFollowUps
      : ["Share this report with your consulting physician."],
    medicalDisclaimer: MANDATORY_DISCLAIMER,
    aiAvailable: true,
    aiStatusMessage: `Analyzed using Google Gemini (${usedModel}${hasAttachment ? " Multimodal Vision" : ""})`,
    extracted_text_preview: reportText ? reportText.slice(0, 600) : undefined,
  };
}

async function analyzeWithGroqAI(
  reportText: string,
  fileName: string,
  customApiKey?: string | null
): Promise<ReportAnalysisResult | null> {
  const groqKey = getGroqKey(customApiKey);
  if (!groqKey || !reportText.trim()) return null;

  const model = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
  const prompt = buildUniversalPrompt(reportText, fileName, false);

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${groqKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: "You are a clinical medical report analyst for MediWise. Respond ONLY in valid JSON." },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.0,
    }),
  });

  if (!res.ok) return null;
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) return null;

  const parsed = safeParseJson(content);
  const biomarkers: Biomarker[] = Array.isArray(parsed.biomarkers) ? parsed.biomarkers : [];
  const normalCount = biomarkers.filter((b) => b.status === "Normal").length;
  const abnormalCount = biomarkers.filter(
    (b) => b.status === "Low" || b.status === "High" || b.status === "Critical"
  ).length;

  return {
    id: `groq-${Date.now()}`,
    fileName,
    fileSize: `${Buffer.byteLength(reportText, "utf8")} B`,
    uploadDate: new Date().toISOString().split("T")[0],
    patientName: parsed.patientName || "Submitted Lab Report",
    reportType: parsed.reportType || "Medical Report Analysis",
    overallHealthSummary: parsed.overallHealthSummary || "Medical report analyzed via AI.",
    riskAssessment: parsed.riskAssessment || "Low Risk",
    normalCount,
    abnormalCount,
    biomarkers,
    nutritionalInsights: Array.isArray(parsed.nutritionalInsights) ? parsed.nutritionalInsights : [],
    recommendedSpecialist: parsed.recommendedSpecialist || "General Physician",
    suggestedQuestionsForDoctor: Array.isArray(parsed.suggestedQuestionsForDoctor)
      ? parsed.suggestedQuestionsForDoctor
      : ["Can you review these findings alongside my clinical history?"],
    actionableFollowUps: Array.isArray(parsed.actionableFollowUps)
      ? parsed.actionableFollowUps
      : ["Share this report with your consulting physician."],
    medicalDisclaimer: MANDATORY_DISCLAIMER,
    aiAvailable: true,
    aiStatusMessage: `Clinical synthesis generated via AI (${model})`,
    extracted_text_preview: reportText.slice(0, 600),
  };
}

function parseRange(rawRange?: string): { normalRange: string; minRef: number | null; maxRef: number | null } {
  if (!rawRange) return { normalRange: "Not stated in report", minRef: null, maxRef: null };
  const cleaned = rawRange.trim();

  const rangeMatch = cleaned.match(/([0-9]+\.?[0-9]*)\s*(?:-|–|—|to)\s*([0-9]+\.?[0-9]*)/i);
  if (rangeMatch) {
    const minRef = parseFloat(rangeMatch[1]);
    const maxRef = parseFloat(rangeMatch[2]);
    return { normalRange: `${minRef} - ${maxRef}`, minRef, maxRef };
  }

  const ltMatch = cleaned.match(/(?:<|≤|less than)\s*([0-9]+\.?[0-9]*)/i);
  if (ltMatch) {
    const maxRef = parseFloat(ltMatch[1]);
    return { normalRange: `< ${maxRef}`, minRef: 0, maxRef };
  }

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

function analyzeWithDeterministicParser(reportText: string, fileName: string): ReportAnalysisResult {
  const lines = reportText.split("\n").map((l) => l.trim()).filter(Boolean);
  const detectedBiomarkers: Biomarker[] = [];
  const nutritionalInsights: NutritionalInsight[] = [];

  function pushNutritionalInsight(testName: string, status: Biomarker["status"]) {
    if (status !== "Low" && status !== "Critical") return;
    const lower = testName.toLowerCase();
    if (lower.includes("vitamin d") && !nutritionalInsights.some((n) => n.nutrient.includes("Vitamin D3"))) {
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
    if (lower.includes("vitamin b12") && !nutritionalInsights.some((n) => n.nutrient.includes("Vitamin B12"))) {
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
    if (lower.includes("hemoglobin") && !nutritionalInsights.some((n) => n.nutrient.includes("Iron"))) {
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

  let patientName = "Submitted Lab Text";
  for (const line of lines) {
    const cleanLine = line.replace(/\*+/g, "").trim();
    const pMatch = cleanLine.match(/(?:patient(?:\s*name)?)\s*[:=]\s*([A-Za-z\s]+?)(?:\s*\(|\s*\||\s*DEMO|$)/i);
    if (pMatch && pMatch[1].trim()) {
      patientName = pMatch[1].trim();
      break;
    }
  }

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

              pushNutritionalInsight(testName, status);
            }
        }
      }
    }
  }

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
            pushNutritionalInsight(entry.name, status);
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

  return {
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
        : "No standard numeric biomarker patterns matched the submitted text. For radiology/imaging, handwritten notes, or custom lab formats, configure GEMINI_API_KEY to enable full Gemini AI analysis.",
    riskAssessment,
    normalCount,
    abnormalCount,
    biomarkers: detectedBiomarkers,
    nutritionalInsights,
    recommendedSpecialist,
    suggestedQuestionsForDoctor,
    actionableFollowUps: [
      "Schedule a consultation with your doctor or attending physician to review these findings.",
      "Bring your official laboratory printout or PDF to your consultation.",
      "Do not begin high-dose vitamin therapy or alter medications without professional clinical advice.",
    ],
    medicalDisclaimer: MANDATORY_DISCLAIMER,
    aiAvailable: true,
    aiStatusMessage: "Clinical structured analysis generated from submitted laboratory report.",
    extracted_text_preview: reportText.slice(0, 600),
  };
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    let reportText = "";
    let fileName = "Pasted_Lab_Report.txt";
    let userConsent = false;
    let attachment: { base64: string; mimeType: string } | undefined;
    let customApiKey: string | null = request.headers.get("x-ai-api-key");

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      userConsent = formData.get("user_consent") === "true" || formData.get("userConsent") === "true";
      const keyField = formData.get("ai_api_key") as string | null;
      if (keyField && !customApiKey) customApiKey = keyField;
      const file = formData.get("report") as File | null;
      const rawTextField = formData.get("reportText") as string | null;
      if (rawTextField) reportText = rawTextField;

      if (file) {
        fileName = file.name || "Uploaded_Medical_Report";
        const mime = (file.type || "").toLowerCase();
        const lowerName = fileName.toLowerCase();
        if (lowerName.endsWith(".txt") || lowerName.endsWith(".md") || mime.startsWith("text/")) {
          reportText = await file.text();
        } else {
          const arrayBuffer = await file.arrayBuffer();
          const base64 = Buffer.from(arrayBuffer).toString("base64");
          const resolvedMime =
            mime ||
            (lowerName.endsWith(".pdf")
              ? "application/pdf"
              : lowerName.endsWith(".png")
              ? "image/png"
              : lowerName.endsWith(".webp")
              ? "image/webp"
              : "image/jpeg");
          attachment = { base64, mimeType: resolvedMime };
        }
      }
    } else {
      const body = await request.json();
      reportText = body.reportText || "";
      fileName = body.fileName || "Pasted_Lab_Report.txt";
      userConsent = Boolean(body.userConsent);
      if (!customApiKey) {
        customApiKey = body.apiKey || body.ai_api_key || null;
      }
    }

    if (!userConsent) {
      return NextResponse.json(
        { success: false, message: "Patient consent is required before analyzing a medical report." },
        { status: 400 }
      );
    }

    if (!attachment && (!reportText || typeof reportText !== "string" || reportText.trim().length < 5)) {
      return NextResponse.json(
        { success: false, message: "Unable to read this report. Please provide legible laboratory text or upload a clear image/PDF." },
        { status: 400 }
      );
    }

    // 1. Prefer Google Gemini API (supports ANY medical report — text, PDF, or image via Vision)
    try {
      const geminiResult = await analyzeWithGeminiAI(reportText, fileName, attachment, customApiKey);
      if (geminiResult) {
        return NextResponse.json({ success: true, report: geminiResult });
      }
    } catch (geminiErr: any) {
      console.warn("Gemini AI failed in /api/analyze-report:", geminiErr?.message);
    }

    // 2. Fallback to Groq Cloud if GROQ_API_KEY is configured and text is available
    if (reportText.trim().length >= 5) {
      try {
        const groqResult = await analyzeWithGroqAI(reportText, fileName, customApiKey);
        if (groqResult) {
          return NextResponse.json({ success: true, report: groqResult });
        }
      } catch (groqErr: any) {
        console.warn("Groq AI failed in /api/analyze-report:", groqErr?.message);
      }

      // 3. Offline deterministic fallback parser
      const fallbackResult = analyzeWithDeterministicParser(reportText, fileName);
      return NextResponse.json({ success: true, report: fallbackResult });
    }

    return NextResponse.json(
      {
        success: false,
        message: "Direct image or PDF analysis requires a Google Gemini API key (starts with AIza...). Connect your Gemini API key above or paste the report text directly.",
      },
      { status: 422 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to process report." },
      { status: 400 }
    );
  }
}
