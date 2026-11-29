/**
 * MediWise Healthcare Platform
 * Google Gemini AI Medical Report Analysis Service
 * Module: Phase 6
 *
 * Capabilities:
 * - Genuine Google GenAI integration using official @google/genai SDK.
 * - Extracts structured clinical biomarkers (values, units, ranges, status).
 * - Detects nutritional deficiencies and generates dietary recommendations.
 * - Evaluates risk assessment (Low, Moderate, High Risk Attention Needed).
 * - Generates targeted questions for the attending physician.
 * - Enforces mandatory clinical educational disclaimer on all outputs.
 * - Rule-based clinical fallback parser when GEMINI_API_KEY is not configured or offline.
 */

const { GoogleGenAI } = require('@google/genai');

const MANDATORY_DISCLAIMER = 
  'MediWise is an AI-powered educational healthcare assistant and does not provide clinical medical diagnosis or treatment prescriptions. Laboratory values must always be evaluated by a qualified healthcare professional in the context of your complete medical history.';

class GeminiService {
  constructor() {
    this.apiKey = process.env.GEMINI_API_KEY;
    this.modelName = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    this.aiClient = null;

    if (this.isConfigured()) {
      try {
        this.aiClient = new GoogleGenAI({ apiKey: this.apiKey });
      } catch (err) {
        console.warn('Failed to initialize Google GenAI client:', err.message);
      }
    }
  }

  isConfigured() {
    return Boolean(
      this.apiKey && 
      this.apiKey !== 'your_gemini_api_key_here' && 
      this.apiKey.trim().length > 10
    );
  }

  /**
   * Analyzes extracted clinical text from laboratory reports
   * @param {string} reportText - Extracted text from PDF or OCR scan
   * @param {object} context - Patient context { patientName, patientAge, gender, reportType }
   * @returns {Promise<object>} Structured ReportAnalysisResult
   */
  async analyzeReport(reportText, context = {}) {
    if (!reportText || reportText.trim().length === 0) {
      return this.generateEmptyFallback(context);
    }

    if (this.isConfigured() && this.aiClient) {
      try {
        return await this.analyzeWithGemini(reportText, context);
      } catch (error) {
        console.warn(`Gemini API call failed: ${error.message}. Engaging clinical rule-based fallback parser.`);
        return this.analyzeWithFallback(reportText, context, `Gemini API error: ${error.message}`);
      }
    }

    // Default to deterministic clinical fallback if key is not configured
    return this.analyzeWithFallback(reportText, context, 'GEMINI_API_KEY not configured in backend/.env');
  }

  /**
   * Calls Google Gemini with structured JSON output & strict clinical safety rules
   */
  async analyzeWithGemini(reportText, context) {
    const prompt = `
You are a clinical laboratory assistant for MediWise. Analyze ONLY the extracted text from this patient's laboratory report.

PATIENT CONTEXT:
- Age: ${context.patientAge ? context.patientAge + ' years' : 'Not specified'}
- Gender: ${context.gender || 'Not specified'}
- Report Category: ${context.reportType || 'General Diagnostic Panel'}

EXTRACTED REPORT TEXT:
"""
${reportText}
"""

STRICT MEDICAL SAFETY & ACCURACY RULES (MANDATORY):
1. NEVER invent or assume any test values, units, or numbers not explicitly written in the EXTRACTED REPORT TEXT.
2. NEVER invent reference ranges. Extract "normalRange" ONLY if a reference range is explicitly printed in the report next to the test. If no reference range is printed in the report, set "normalRange": "Not stated in report" and "status": "Not Determined".
3. NEVER automatically add Vitamin D, Vitamin B12, Iron, or other deficiencies unless that specific biomarker test was explicitly present in the report AND measured below its printed reference range. If no deficiencies are evidenced in the report, "nutritionalInsights" MUST be an empty array [].
4. NEVER diagnose diseases or prescribe medications/dosages.
5. Clearly distinguish extracted report values from general educational explanations. If insufficient information is present, explicitly state that it could not be determined from the report.

OUTPUT FORMAT REQUIREMENTS:
Output ONLY valid JSON conforming strictly to this structure:
{
  "reportType": "Report title detected from text (or 'Diagnostic Laboratory Report')",
  "overallHealthSummary": "2-3 clear sentences summarizing ONLY the explicitly extracted findings and whether values are within or outside the report's printed reference ranges.",
  "riskAssessment": "Low Risk" | "Moderate Risk" | "High Risk Attention Needed",
  "biomarkers": [
    {
      "name": "Exact parameter name from report",
      "category": "Department (e.g. Complete Blood Count, Lipid Profile, Metabolic)",
      "value": "Exact measured value from report",
      "unit": "Unit from report (or empty string if missing)",
      "normalRange": "Exact reference range printed in report, or 'Not stated in report'",
      "status": "Normal" | "Low" | "High" | "Critical" | "Not Determined",
      "explanation": "One plain-language educational sentence explaining what this test measures.",
      "clinicalSignificance": "Objective comparison against the report's stated range (or state that significance cannot be determined if range is missing)."
    }
  ],
  "nutritionalInsights": [
    {
      "nutrient": "Only include if explicitly tested and below printed reference range",
      "status": "Borderline" | "Deficient",
      "deficiencyName": "Descriptive note based ONLY on lab value (never a formal diagnosis)",
      "possibleCauses": ["General educational cause 1", "Cause 2"],
      "commonSymptoms": ["General symptom 1", "Symptom 2"],
      "recommendedFoods": ["Whole food 1", "Food 2", "Food 3"],
      "dietaryTips": "Safe general nutrition tip; advise consulting physician before supplements."
    }
  ],
  "recommendedSpecialist": "Relevant specialist (or 'General Physician')",
  "suggestedQuestionsForDoctor": [
    "3 to 4 questions specifically tailored to the actual extracted results in this report."
  ],
  "actionableFollowUps": [
    "2 to 3 safe, non-prescriptive next steps (e.g. share this report with your consulting physician)."
  ]
}
`;

    const response = await this.aiClient.models.generateContent({
      model: this.modelName,
      contents: prompt,
      config: {
        temperature: 0.0,
        responseMimeType: 'application/json'
      }
    });

    const rawJsonText = response.text;
    const parsed = JSON.parse(rawJsonText);

    // Compute counts
    const biomarkers = Array.isArray(parsed.biomarkers) ? parsed.biomarkers : [];
    const normalCount = biomarkers.filter(b => b.status === 'Normal').length;
    const abnormalCount = biomarkers.filter(b => b.status === 'Low' || b.status === 'High' || b.status === 'Critical').length;

    return {
      ...parsed,
      biomarkers,
      normalCount,
      abnormalCount,
      aiAvailable: true,
      aiStatusMessage: `Analyzed using ${this.modelName}`,
      medicalDisclaimer: MANDATORY_DISCLAIMER,
      geminiModelUsed: `${this.modelName} (Official GenAI API)`
    };
  }

  /**
   * Honest rule-based OCR extraction fallback when Gemini API is unavailable.
   * STRICT RULE: Never invents values, never invents reference ranges, and never assumes deficiencies.
   */
  analyzeWithFallback(reportText, context, fallbackReason) {
    const lines = reportText.split('\n').map(l => l.trim()).filter(Boolean);

    const biomarkerMatchers = [
      {
        name: 'Hemoglobin (Hb)',
        category: 'Complete Blood Count',
        regex: /(?:hemoglobin|hb|hgb)[\s:=]+([0-9]+\.?[0-9]*)\s*(g\/dl|g\/l)?/i,
        defaultUnit: 'g/dL',
        explanation: 'Hemoglobin is the protein in red blood cells that carries oxygen throughout your body.'
      },
      {
        name: 'Serum Ferritin',
        category: 'Iron Profile',
        regex: /(?:ferritin|serum ferritin)[\s:=]+([0-9]+\.?[0-9]*)\s*(ng\/ml|µg\/l|ug\/l)?/i,
        defaultUnit: 'ng/mL',
        explanation: 'Ferritin reflects stored iron levels in your body.'
      },
      {
        name: 'Fasting Blood Glucose',
        category: 'Metabolic & Glucose',
        regex: /(?:fasting blood sugar|fasting glucose|fbs|glucose[\s,-]*fasting)[\s:=]+([0-9]+\.?[0-9]*)\s*(mg\/dl|mmol\/l)?/i,
        defaultUnit: 'mg/dL',
        explanation: 'Measures blood glucose concentration after fasting.'
      },
      {
        name: 'HbA1c (Glycated Hemoglobin)',
        category: 'Metabolic & Glucose',
        regex: /(?:hba1c|glycated hemoglobin)[\s:=]+([0-9]+\.?[0-9]*)\s*(%)?/i,
        defaultUnit: '%',
        explanation: 'Reflects average blood sugar over the past 2 to 3 months.'
      },
      {
        name: 'Total Cholesterol',
        category: 'Lipid Profile',
        regex: /(?:total cholesterol|cholesterol[\s,-]*total)[\s:=]+([0-9]+\.?[0-9]*)\s*(mg\/dl)?/i,
        defaultUnit: 'mg/dL',
        explanation: 'Measures total cholesterol circulating in blood.'
      },
      {
        name: 'Triglycerides',
        category: 'Lipid Profile',
        regex: /(?:triglycerides|tg)[\s:=]+([0-9]+\.?[0-9]*)\s*(mg\/dl)?/i,
        defaultUnit: 'mg/dL',
        explanation: 'Measures blood triglycerides (fats).'
      },
      {
        name: '25-Hydroxy Vitamin D3',
        category: 'Vitamins & Minerals',
        regex: /(?:25[\s-]*hydroxy[\s-]*vitamin[\s-]*d3?|vitamin[\s-]*d3?)[\s:=]+([0-9]+\.?[0-9]*)\s*(ng\/ml|nmol\/l)?/i,
        defaultUnit: 'ng/mL',
        explanation: 'Measures Vitamin D levels important for bone health and calcium regulation.'
      },
      {
        name: 'Vitamin B12',
        category: 'Vitamins & Minerals',
        regex: /(?:vitamin[\s-]*b12|cobalamin)[\s:=]+([0-9]+\.?[0-9]*)\s*(pg\/ml)?/i,
        defaultUnit: 'pg/mL',
        explanation: 'Measures Vitamin B12 essential for nerve and blood cell function.'
      },
      {
        name: 'Serum Creatinine',
        category: 'Kidney Function',
        regex: /(?:serum creatinine|creatinine)[\s:=]+([0-9]+\.?[0-9]*)\s*(mg\/dl)?/i,
        defaultUnit: 'mg/dL',
        explanation: 'Measures a waste byproduct filtered by the kidneys.'
      },
      {
        name: 'Total Leukocyte Count (WBC)',
        category: 'Complete Blood Count',
        regex: /(?:total leukocyte count|wbc count|wbc)[\s:=]+([0-9,]+)\s*(cells\/mcl|\/mcl|\/ul)?/i,
        defaultUnit: 'cells/mcL',
        explanation: 'Measures white blood cells involved in immune defense.'
      },
      {
        name: 'Platelet Count',
        category: 'Complete Blood Count',
        regex: /(?:platelet count|platelets)[\s:=]+([0-9,]+)\s*(cells\/mcl|\/mcl|\/ul|lakh\/cumm)?/i,
        defaultUnit: 'cells/mcL',
        explanation: 'Measures blood platelets involved in clotting.'
      }
    ];

    const extractedBiomarkers = [];
    const nutritionalInsights = [];

    // Extract reference range ONLY if explicitly printed on the same line (e.g., "12.0 - 15.5", "Ref: 70-99", "(30 - 100)")
    const rangeRegex = /(?:ref(?:erence)?[\s:]*|normal[\s:]*)?\(?([0-9]+\.?[0-9]*)\s*(?:-|to|–)\s*([0-9]+\.?[0-9]*)\)?/i;

    for (const def of biomarkerMatchers) {
      for (const line of lines) {
        const match = line.match(def.regex);
        if (match && match[1]) {
          // Prevent duplicate match for the same biomarker
          if (extractedBiomarkers.some(b => b.name === def.name)) break;

          const rawVal = match[1].replace(/,/g, '');
          const numVal = parseFloat(rawVal);
          const unit = match[2] || def.defaultUnit;

          // Look for printed reference range AFTER the measured value on the same line
          const remainderAfterMatch = line.slice((match.index || 0) + match[0].length);
          const rangeMatch = remainderAfterMatch.match(rangeRegex);

          let normalRange = 'Not stated in report';
          let status = 'Not Determined';
          let clinicalSignificance = 'No reference range was explicitly detected on this line. Verify against your printed lab report.';

          if (rangeMatch && rangeMatch[1] && rangeMatch[2]) {
            const minRef = parseFloat(rangeMatch[1].replace(/,/g, ''));
            const maxRef = parseFloat(rangeMatch[2].replace(/,/g, ''));
            if (!isNaN(minRef) && !isNaN(maxRef) && maxRef > minRef && !isNaN(numVal)) {
              normalRange = `${rangeMatch[1]} - ${rangeMatch[2]}`;
              if (numVal < minRef) {
                status = numVal < minRef * 0.65 ? 'Critical' : 'Low';
                clinicalSignificance = `Measured value (${numVal} ${unit}) is below the report's printed reference range (${normalRange}). Discuss with your physician.`;
              } else if (numVal > maxRef) {
                status = numVal > maxRef * 1.5 ? 'Critical' : 'High';
                clinicalSignificance = `Measured value (${numVal} ${unit}) is above the report's printed reference range (${normalRange}). Discuss with your physician.`;
              } else {
                status = 'Normal';
                clinicalSignificance = `Measured value (${numVal} ${unit}) is within the report's printed reference range (${normalRange}).`;
              }
            }
          }

          extractedBiomarkers.push({
            name: def.name,
            category: def.category,
            value: isNaN(numVal) ? match[1] : numVal,
            unit,
            normalRange,
            status,
            explanation: def.explanation,
            clinicalSignificance
          });

          // Only add nutritional insight if explicitly measured AND proven Low/Critical against the report's OWN reference range
          if (def.name.includes('Vitamin D') && (status === 'Low' || status === 'Critical')) {
            nutritionalInsights.push({
              nutrient: 'Vitamin D3',
              status: status === 'Critical' ? 'Deficient' : 'Borderline',
              deficiencyName: 'Low Vitamin D3 (Below Report Reference Range)',
              possibleCauses: ['Limited sunlight exposure', 'Dietary insufficiency'],
              commonSymptoms: ['Fatigue', 'Bone or muscle discomfort'],
              recommendedFoods: ['Fortified milk', 'Egg yolks', 'Sunlight-exposed mushrooms'],
              dietaryTips: 'Value fell below your printed lab reference range. Discuss safe supplementation with your physician.'
            });
          }

          if ((def.name.includes('Ferritin') || def.name.includes('Hemoglobin')) && (status === 'Low' || status === 'Critical')) {
            if (!nutritionalInsights.some(n => n.nutrient.includes('Iron'))) {
              nutritionalInsights.push({
                nutrient: 'Iron / Hemoglobin',
                status: status === 'Critical' ? 'Deficient' : 'Borderline',
                deficiencyName: 'Low Hemoglobin/Iron Marker (Below Report Reference Range)',
                possibleCauses: ['Low dietary iron', 'Absorption factors'],
                commonSymptoms: ['Fatigue', 'Reduced stamina'],
                recommendedFoods: ['Spinach', 'Lentils and beans', 'Pomegranate', 'Vitamin C-rich citrus'],
                dietaryTips: 'Value fell below your printed lab reference range. Consult your doctor for proper evaluation.'
              });
            }
          }
        }
      }
    }

    const normalCount = extractedBiomarkers.filter(b => b.status === 'Normal').length;
    const abnormalCount = extractedBiomarkers.filter(b => b.status === 'Low' || b.status === 'High' || b.status === 'Critical').length;
    const hasCritical = extractedBiomarkers.some(b => b.status === 'Critical');

    let riskAssessment = 'Low Risk';
    if (hasCritical || abnormalCount >= 3) {
      riskAssessment = 'High Risk Attention Needed';
    } else if (abnormalCount > 0) {
      riskAssessment = 'Moderate Risk';
    }

    const overallHealthSummary = extractedBiomarkers.length > 0
      ? `OCR extracted ${extractedBiomarkers.length} parameter(s) directly from your document. Gemini AI clinical interpretation is currently unavailable (${fallbackReason}); therefore, automated synthesis was not performed.`
      : `Document OCR completed, but no structured numeric biomarker lines matched standard patterns. Gemini AI is currently unavailable (${fallbackReason}). Review the extracted OCR text preview or consult your physician directly.`;

    return {
      reportType: context.reportType || 'OCR Extracted Document',
      overallHealthSummary,
      riskAssessment,
      biomarkers: extractedBiomarkers,
      normalCount,
      abnormalCount,
      nutritionalInsights,
      recommendedSpecialist: 'General Physician',
      suggestedQuestionsForDoctor: [
        'Can you interpret these measured laboratory values alongside my clinical history?',
        'Are any values without printed reference ranges concerning for my age and profile?'
      ],
      actionableFollowUps: [
        'Share the original laboratory printout with your treating physician.',
        'Configure a valid GEMINI_API_KEY on the backend to enable full AI plain-language interpretation.'
      ],
      aiAvailable: false,
      aiStatusMessage: `AI analysis unavailable (${fallbackReason}). Showing direct OCR-extracted values only.`,
      medicalDisclaimer: MANDATORY_DISCLAIMER,
      geminiModelUsed: 'OCR Only (AI Unavailable)'
    };
  }

  generateEmptyFallback(context) {
    return {
      reportType: context.reportType || 'Medical Report',
      overallHealthSummary: 'No legible clinical text could be extracted from this document. Please ensure the uploaded file is a clear scan or high-resolution PDF.',
      riskAssessment: 'Low Risk',
      biomarkers: [],
      normalCount: 0,
      abnormalCount: 0,
      nutritionalInsights: [],
      recommendedSpecialist: 'General Physician',
      suggestedQuestionsForDoctor: ['Please review my physical laboratory printout directly.'],
      actionableFollowUps: ['Re-upload a clearer image or digital PDF version of this laboratory report.'],
      medicalDisclaimer: MANDATORY_DISCLAIMER,
      geminiModelUsed: 'None (Unreadable Document)'
    };
  }
}

module.exports = new GeminiService();
