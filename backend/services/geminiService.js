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
   * Calls Google Gemini 2.5 Flash with structured JSON output instructions
   */
  async analyzeWithGemini(reportText, context) {
    const prompt = `
You are an expert clinical laboratory analysis assistant for the MediWise healthcare platform.
Analyze the following patient medical report text and produce a clean, structured JSON analysis.

PATIENT CONTEXT:
- Name: ${context.patientName || 'Patient'}
- Age: ${context.patientAge ? context.patientAge + ' years' : 'Not specified'}
- Gender: ${context.gender || 'Not specified'}
- Report Category: ${context.reportType || 'General Diagnostic Panel'}

CLINICAL TEXT EXTRACTED FROM REPORT:
"""
${reportText}
"""

OUTPUT FORMAT REQUIREMENTS:
Output ONLY valid, parseable JSON conforming strictly to this structure:
{
  "reportType": "Detected or confirmed report name (e.g. Complete Blood Count, Lipid Profile)",
  "overallHealthSummary": "2-3 concise, empathetic sentences explaining the key findings in simple language that a patient or senior caregiver can understand.",
  "riskAssessment": "Low Risk" | "Moderate Risk" | "High Risk Attention Needed",
  "biomarkers": [
    {
      "name": "Standard lab parameter name (e.g. Hemoglobin, Total Cholesterol)",
      "category": "Department (e.g. Complete Blood Count, Lipid Profile, Kidney Function, Vitamins)",
      "value": "Reported value as number or clean string (e.g. 10.2, 145)",
      "unit": "Unit of measurement (e.g. g/dL, mg/dL, ng/mL)",
      "normalRange": "Standard biological reference interval (e.g. 12.0 - 15.5)",
      "status": "Normal" | "Low" | "High" | "Critical",
      "explanation": "One clear sentence explaining what this marker does in the human body.",
      "clinicalSignificance": "What this specific level indicates and common symptoms or implications."
    }
  ],
  "nutritionalInsights": [
    {
      "nutrient": "Name of nutrient (e.g. Vitamin D3, Iron, Vitamin B12, Calcium)",
      "status": "Optimal" | "Borderline" | "Deficient",
      "deficiencyName": "e.g. Hypovitaminosis D, Microcytic Anemia",
      "possibleCauses": ["Cause 1", "Cause 2"],
      "commonSymptoms": ["Symptom 1", "Symptom 2"],
      "recommendedFoods": ["Food 1", "Food 2", "Food 3"],
      "dietaryTips": "Practical, safe dietary guidance."
    }
  ],
  "recommendedSpecialist": "Appropriate medical specialist to consult (e.g. General Physician, Endocrinologist, Cardiologist)",
  "suggestedQuestionsForDoctor": [
    "3 to 5 targeted, insightful questions the patient should ask their doctor at their next visit."
  ],
  "actionableFollowUps": [
    "3 to 4 non-prescriptive, safe lifestyle or dietary actions (e.g. hydration, sunlight, follow-up testing schedule)."
  ]
}

SAFETY RULES:
- Never provide drug prescriptions or medical dosage recommendations.
- Keep language compassionate, objective, and scientifically accurate.
`;

    const response = await this.aiClient.models.generateContent({
      model: this.modelName,
      contents: prompt,
      config: {
        temperature: 0.1,
        responseMimeType: 'application/json'
      }
    });

    const rawJsonText = response.text;
    const parsed = JSON.parse(rawJsonText);

    // Compute counts
    const biomarkers = Array.isArray(parsed.biomarkers) ? parsed.biomarkers : [];
    const normalCount = biomarkers.filter(b => b.status === 'Normal').length;
    const abnormalCount = biomarkers.filter(b => b.status !== 'Normal').length;

    return {
      ...parsed,
      biomarkers,
      normalCount,
      abnormalCount,
      medicalDisclaimer: MANDATORY_DISCLAIMER,
      geminiModelUsed: `${this.modelName} (Official GenAI API)`
    };
  }

  /**
   * Deterministic rule-based clinical fallback parser when Gemini is unavailable
   */
  analyzeWithFallback(reportText, context, fallbackReason) {
    const lower = reportText.toLowerCase();

    // Standard clinical test definitions for regex extraction
    const biomarkerMatchers = [
      {
        name: 'Hemoglobin (Hb)',
        category: 'Complete Blood Count',
        regex: /(?:hemoglobin|hb|hgb)[\s:=]+([0-9]+\.?[0-9]*)\s*(g\/dl)?/i,
        unit: 'g/dL',
        normalRange: '12.0 - 15.5',
        low: 12.0,
        high: 15.5,
        criticalLow: 8.0,
        explanation: 'Hemoglobin is the iron-containing protein in red blood cells that transports oxygen.',
        clinicalSignificance: 'Low levels suggest anemia, which can cause fatigue, dizziness, and low stamina.'
      },
      {
        name: 'Serum Ferritin',
        category: 'Iron Profile',
        regex: /(?:ferritin|serum ferritin)[\s:=]+([0-9]+\.?[0-9]*)\s*(ng\/ml|µg\/l)?/i,
        unit: 'ng/mL',
        normalRange: '20.0 - 200.0',
        low: 20.0,
        high: 200.0,
        criticalLow: 10.0,
        explanation: 'Ferritin measures the total amount of iron stored inside your body tissues.',
        clinicalSignificance: 'Low ferritin indicates depleted iron stores and iron deficiency.'
      },
      {
        name: 'Fasting Blood Glucose',
        category: 'Diabetes & Glucose Metabolism',
        regex: /(?:fasting blood sugar|fasting glucose|fbs|glucose[\s,-]*fasting)[\s:=]+([0-9]+\.?[0-9]*)\s*(mg\/dl)?/i,
        unit: 'mg/dL',
        normalRange: '70 - 99',
        low: 70,
        high: 99,
        criticalHigh: 200,
        explanation: 'Fasting blood glucose measures blood sugar after at least 8 hours of fasting.',
        clinicalSignificance: 'Elevated fasting sugar indicates impaired glucose tolerance or diabetes.'
      },
      {
        name: 'HbA1c (Glycated Hemoglobin)',
        category: 'Diabetes & Glucose Metabolism',
        regex: /(?:hba1c|glycated hemoglobin)[\s:=]+([0-9]+\.?[0-9]*)\s*(%)?/i,
        unit: '%',
        normalRange: '4.0 - 5.6',
        low: 4.0,
        high: 5.6,
        criticalHigh: 9.0,
        explanation: 'HbA1c reflects your average blood sugar control over the past 2 to 3 months.',
        clinicalSignificance: 'Levels between 5.7% and 6.4% indicate pre-diabetes; 6.5% or higher indicates diabetes.'
      },
      {
        name: 'Total Cholesterol',
        category: 'Lipid Profile',
        regex: /(?:total cholesterol|cholesterol[\s,-]*total)[\s:=]+([0-9]+\.?[0-9]*)\s*(mg\/dl)?/i,
        unit: 'mg/dL',
        normalRange: '125 - 200',
        low: 125,
        high: 200,
        criticalHigh: 260,
        explanation: 'Total cholesterol is the total amount of cholesterol in your bloodstream.',
        clinicalSignificance: 'High levels increase long-term risk of plaque buildup in blood vessels.'
      },
      {
        name: 'Triglycerides',
        category: 'Lipid Profile',
        regex: /(?:triglycerides|tg)[\s:=]+([0-9]+\.?[0-9]*)\s*(mg\/dl)?/i,
        unit: 'mg/dL',
        normalRange: '50 - 150',
        low: 50,
        high: 150,
        criticalHigh: 300,
        explanation: 'Triglycerides are a type of fat found in blood, stored from unused calories.',
        clinicalSignificance: 'Elevated triglycerides are linked to metabolic syndrome and cardiovascular stress.'
      },
      {
        name: '25-Hydroxy Vitamin D3',
        category: 'Vitamins & Minerals',
        regex: /(?:vitamin[\s-]*d3?|25[\s-]*hydroxy[\s-]*vitamin[\s-]*d)[\s:=]+([0-9]+\.?[0-9]*)\s*(ng\/ml)?/i,
        unit: 'ng/mL',
        normalRange: '30.0 - 100.0',
        low: 30.0,
        high: 100.0,
        criticalLow: 12.0,
        explanation: 'Vitamin D is essential for calcium absorption, bone strength, and immune regulation.',
        clinicalSignificance: 'Deficiency causes bone aches, muscle fatigue, and increased risk of osteopenia.'
      },
      {
        name: 'Vitamin B12',
        category: 'Vitamins & Minerals',
        regex: /(?:vitamin[\s-]*b12|cobalamin)[\s:=]+([0-9]+\.?[0-9]*)\s*(pg\/ml)?/i,
        unit: 'pg/mL',
        normalRange: '211 - 911',
        low: 211,
        high: 911,
        criticalLow: 150,
        explanation: 'Vitamin B12 is crucial for nerve tissue health, brain function, and red blood cells.',
        clinicalSignificance: 'Deficiency can cause numbness or tingling in extremities, fatigue, and memory fog.'
      },
      {
        name: 'Serum Creatinine',
        category: 'Kidney Function',
        regex: /(?:serum creatinine|creatinine)[\s:=]+([0-9]+\.?[0-9]*)\s*(mg\/dl)?/i,
        unit: 'mg/dL',
        normalRange: '0.6 - 1.2',
        low: 0.6,
        high: 1.2,
        criticalHigh: 2.5,
        explanation: 'Creatinine is a waste product filtered from the blood by healthy kidneys.',
        clinicalSignificance: 'Elevated levels may signal reduced kidney filtration efficiency.'
      },
      {
        name: 'Total Leukocyte Count (WBC)',
        category: 'Complete Blood Count',
        regex: /(?:total leukocyte count|wbc|wbc count)[\s:=]+([0-9,]+)\s*(cells\/mcl|\/mcl)?/i,
        unit: 'cells/mcL',
        normalRange: '4,000 - 11,000',
        low: 4000,
        high: 11000,
        criticalHigh: 20000,
        explanation: 'White blood cells are the frontline defense of your immune system against infections.',
        clinicalSignificance: 'Elevated counts suggest active infection or inflammation; low counts suggest immune suppression.'
      },
      {
        name: 'Platelet Count',
        category: 'Complete Blood Count',
        regex: /(?:platelet count|platelets)[\s:=]+([0-9,]+)\s*(cells\/mcl|\/mcl)?/i,
        unit: 'cells/mcL',
        normalRange: '150,000 - 450,000',
        low: 150000,
        high: 450000,
        criticalLow: 50000,
        explanation: 'Platelets are essential blood cells that form clots to prevent excessive bleeding.',
        clinicalSignificance: 'Normal clotting capability.'
      }
    ];

    const extractedBiomarkers = [];
    const nutritionalInsights = [];

    for (const def of biomarkerMatchers) {
      const match = reportText.match(def.regex);
      if (match && match[1]) {
        const rawVal = match[1].replace(/,/g, '');
        const numVal = parseFloat(rawVal);
        let status = 'Normal';

        if (!isNaN(numVal)) {
          if (def.criticalLow && numVal <= def.criticalLow) {
            status = 'Critical';
          } else if (def.criticalHigh && numVal >= def.criticalHigh) {
            status = 'Critical';
          } else if (def.low && numVal < def.low) {
            status = 'Low';
          } else if (def.high && numVal > def.high) {
            status = 'High';
          }
        }

        extractedBiomarkers.push({
          name: def.name,
          category: def.category,
          value: isNaN(numVal) ? match[1] : numVal,
          unit: def.unit,
          normalRange: def.normalRange,
          status,
          explanation: def.explanation,
          clinicalSignificance: def.clinicalSignificance
        });

        // Trigger nutritional guidance if vitamin or iron is low
        if (def.name.includes('Vitamin D') && (status === 'Low' || status === 'Critical')) {
          nutritionalInsights.push({
            nutrient: 'Vitamin D3',
            status: status === 'Critical' ? 'Deficient' : 'Borderline',
            deficiencyName: 'Hypovitaminosis D',
            possibleCauses: ['Limited direct sunlight exposure', 'Dietary insufficiency', 'Reduced cutaneous synthesis'],
            commonSymptoms: ['Fatigue', 'Bone and lower back discomfort', 'Muscle cramps'],
            recommendedFoods: ['Fortified milk and plant milks', 'Egg yolks', 'Mushrooms exposed to sunlight', 'Fatty fish'],
            dietaryTips: 'Aim for 15-20 minutes of morning sunlight. Discuss therapeutic Vitamin D3 supplementation with your doctor.'
          });
        }

        if (def.name.includes('Ferritin') || def.name.includes('Hemoglobin')) {
          if (status === 'Low' || status === 'Critical') {
            if (!nutritionalInsights.some(n => n.nutrient === 'Iron')) {
              nutritionalInsights.push({
                nutrient: 'Iron & Hemoglobin',
                status: 'Deficient',
                deficiencyName: 'Microcytic Iron-Deficiency Anemia',
                possibleCauses: ['Inadequate dietary iron intake', 'Poor gut absorption', 'Slow blood loss'],
                commonSymptoms: ['General exhaustion', 'Cold hands and feet', 'Paleness', 'Shortness of breath on exertion'],
                recommendedFoods: ['Spinach, beet greens, and moringa leaves', 'Lentils, chickpeas, and beans', 'Jaggery and dates', 'Pomegranate and raisins'],
                dietaryTips: 'Pair plant iron sources with Vitamin C (such as lemon juice or amla) to multiply iron absorption.'
              });
            }
          }
        }
      }
    }

    // If no markers matched by regex, provide generic summary from text lines
    if (extractedBiomarkers.length === 0) {
      extractedBiomarkers.push({
        name: 'Report General Findings',
        category: 'Diagnostic Screen',
        value: 'Analyzed',
        unit: 'Text',
        normalRange: 'Standard',
        status: 'Normal',
        explanation: 'Clinical laboratory document processed through OCR character scanning.',
        clinicalSignificance: 'Document text indexed. Please consult with your physician for individual biomarker diagnosis.'
      });
    }

    const normalCount = extractedBiomarkers.filter(b => b.status === 'Normal').length;
    const abnormalCount = extractedBiomarkers.filter(b => b.status !== 'Normal').length;
    const hasCritical = extractedBiomarkers.some(b => b.status === 'Critical');

    let riskAssessment = 'Low Risk';
    if (hasCritical || abnormalCount >= 3) {
      riskAssessment = 'High Risk Attention Needed';
    } else if (abnormalCount > 0) {
      riskAssessment = 'Moderate Risk';
    }

    let overallHealthSummary = `The medical report has been processed. ${extractedBiomarkers.length} laboratory parameters were extracted. `;
    if (abnormalCount > 0) {
      overallHealthSummary += `There are ${abnormalCount} parameter(s) falling outside standard reference ranges requiring clinical review.`;
    } else {
      overallHealthSummary += 'All extracted parameters appear to be within stable biological reference ranges.';
    }

    let recommendedSpecialist = 'General Physician';
    if (lower.includes('glucose') || lower.includes('hba1c') || lower.includes('diabetes')) {
      recommendedSpecialist = 'Endocrinologist / Diabetologist';
    } else if (lower.includes('cholesterol') || lower.includes('lipid') || lower.includes('cardio')) {
      recommendedSpecialist = 'Cardiologist / Internal Medicine';
    } else if (lower.includes('creatinine') || lower.includes('urea') || lower.includes('kidney')) {
      recommendedSpecialist = 'Nephrologist';
    }

    return {
      reportType: context.reportType || 'Comprehensive Diagnostic Panel',
      overallHealthSummary,
      riskAssessment,
      biomarkers: extractedBiomarkers,
      normalCount,
      abnormalCount,
      nutritionalInsights,
      recommendedSpecialist,
      suggestedQuestionsForDoctor: [
        'Do any of the out-of-range values require immediate therapeutic intervention or prescription adjustments?',
        'Would you recommend repeat laboratory testing in 4 to 8 weeks to track progress?',
        'Are there specific dietary or lifestyle modifications I should prioritize based on these findings?'
      ],
      actionableFollowUps: [
        'Share this digital analysis summary with your consulting doctor during your next appointment.',
        'Maintain daily hydration and record any recurrent physical symptoms.',
        'Schedule follow-up appointment if any parameters are marked Critical or Borderline.'
      ],
      medicalDisclaimer: MANDATORY_DISCLAIMER,
      geminiModelUsed: 'Clinical Rule-Based Fallback Engine'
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
