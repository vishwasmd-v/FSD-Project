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

const fs = require('fs');
const path = require('path');
try {
  const dotenv = require('dotenv');
  const candidates = [
    path.resolve(process.cwd(), '.env.local'),
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), 'backend/.env'),
    path.resolve(__dirname, '../../.env.local'),
    path.resolve(__dirname, '../.env'),
  ];
  for (const envPath of candidates) {
    if (fs.existsSync(envPath)) dotenv.config({ path: envPath, quiet: true });
  }
} catch (_) {}
const { GoogleGenAI } = require('@google/genai');

const MANDATORY_DISCLAIMER = 
  'MediWise is an AI-powered educational healthcare assistant and does not provide clinical medical diagnosis or treatment prescriptions. Laboratory values must always be evaluated by a qualified healthcare professional in the context of your complete medical history.';

const MULTIMODAL_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'application/pdf'
];

function safeParseJsonResponse(rawText) {
  if (!rawText) throw new Error('Empty response from AI engine');
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

class GeminiService {
  constructor() {
    this.apiKey = process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY;
    this.isGroq = Boolean(this.apiKey && this.apiKey.startsWith('gsk_'));
    this.modelName = this.isGroq
      ? (process.env.GROQ_MODEL || 'openai/gpt-oss-120b')
      : (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite');
    this.aiClient = null;

    if (this.hasGoogleGeminiKey()) {
      try {
        this.aiClient = new GoogleGenAI({ apiKey: this.getGoogleGeminiKey() });
      } catch (err) {
        console.warn('Failed to initialize Google GenAI client:', err.message);
      }
    }
  }

  getGoogleGeminiKey(overrideKey = null) {
    const cleanOverride = typeof overrideKey === 'string' ? overrideKey.trim() : '';
    if (cleanOverride && !cleanOverride.startsWith('gsk_') && cleanOverride.length > 10) {
      return cleanOverride;
    }
    const key = process.env.GEMINI_API_KEY || process.env.Gemini_API_KEY || process.env.gemini_api_key;
    if (key && !key.startsWith('gsk_') && key !== 'your_gemini_api_key_here' && key !== 'your_google_gemini_api_key_here' && key.trim().length > 10) {
      return key.trim();
    }
    return null;
  }

  getGroqKey(overrideKey = null) {
    const cleanOverride = typeof overrideKey === 'string' ? overrideKey.trim() : '';
    if (cleanOverride && cleanOverride.startsWith('gsk_') && cleanOverride.length > 10) {
      return cleanOverride;
    }
    const groqEnv = process.env.GROQ_API_KEY || process.env.Groq_API_KEY || process.env.groq_api_key;
    if (groqEnv && groqEnv.startsWith('gsk_') && groqEnv.trim().length > 10) {
      return groqEnv.trim();
    }
    const gemEnv = process.env.GEMINI_API_KEY || process.env.Gemini_API_KEY || process.env.gemini_api_key;
    if (gemEnv && gemEnv.startsWith('gsk_') && gemEnv.trim().length > 10) {
      return gemEnv.trim();
    }
    return null;
  }

  hasGoogleGeminiKey(overrideKey = null) {
    return Boolean(this.getGoogleGeminiKey(overrideKey));
  }

  canUseMultimodal(overrideKey = null) {
    return this.hasGoogleGeminiKey(overrideKey);
  }

  isConfigured(overrideKey = null) {
    return Boolean(this.getGoogleGeminiKey(overrideKey) || this.getGroqKey(overrideKey));
  }

  buildUniversalMedicalPrompt(reportText, context = {}, hasAttachment = false) {
    const cleanText = (reportText || '').trim();
    return `
You are a senior clinical medical document analyst for MediWise. Analyze the provided medical report thoroughly — whether it is a blood/urine/stool laboratory panel, lipid/thyroid/vitamin profile, radiology or imaging report (X-Ray, MRI, CT, Ultrasound, Echo), ECG, pathology/biopsy report, doctor prescription, or hospital discharge summary.

PATIENT CONTEXT:
- Age: ${context.patientAge ? context.patientAge + ' years' : 'Not specified'}
- Gender: ${context.gender || 'Not specified'}
- Submitted Category / Filename: ${context.reportType || 'General Medical Report'}

${hasAttachment ? 'ATTACHED DOCUMENT: Inspect the attached image or PDF document directly with high visual precision to read every single row, table cell, header, qualitative impression, and reference interval.' : ''}
${cleanText ? `EXTRACTED TEXT CONTENT:\n"""\n${cleanText}\n"""` : '(No pre-extracted text — read the attached image/PDF directly.)'}

STRICT MEDICAL SAFETY & ACCURACY RULES (MANDATORY):
1. NEVER invent or fabricate any test names, measured values, units, or findings that do not appear in the report.
2. NEVER invent numeric reference ranges. For lab parameters, extract "normalRange" ONLY if a reference range is explicitly stated in the report; otherwise set "normalRange": "Not stated in report" and "status": "Not Determined".
3. For non-numeric / qualitative medical findings (e.g. Radiology impressions like "L4-L5 disc bulge", ECG "Normal sinus rhythm", Serology "Non-Reactive", or Prescription medications): still include each key clinical finding in the "biomarkers" array! Put the finding summary in "value", set "unit": "", set "normalRange" to "Qualitative Finding" (or stated clinical baseline), and set "status" to "Normal" (if unremarkable/negative/normal), "High"/"Low"/"Critical" (if abnormal/concerning), or "Not Determined" (if informational).
4. NEVER assume deficiencies (Vitamin D, B12, Iron, etc.) unless explicitly evidenced in the report. If none are evidenced, return "nutritionalInsights": [].
5. NEVER issue a formal diagnosis or prescribe medication dosages. Use clear, empathetic educational language.

  OUTPUT FORMAT REQUIREMENTS:
Output ONLY valid JSON conforming strictly to this structure:
{
  ${hasAttachment && !cleanText ? '"extractedText": "Complete verbatim transcription of all readable text, headings, test tables, values, units, reference ranges, medications, and impressions visible in the attached document.",' : ''}
  "reportType": "Classify STRICTLY using one of these canonical types: 'Blood Test' (use for any CBC, glucose, lipid, thyroid, liver, kidney, urine, or vitamin lab panel), 'X-Ray', 'MRI', 'CT Scan', 'ECG', 'Ultrasound', 'Prescription', 'Discharge Summary', 'Psychological Evaluation', or 'Medical Report'",
  "overallHealthSummary": "2-4 clear sentences summarizing the key findings from this document in plain, patient-friendly language.",
  "riskAssessment": "Low Risk" | "Moderate Risk" | "High Risk Attention Needed",
  "biomarkers": [
    {
      "name": "Exact test, parameter, anatomical region, or clinical section name",
      "category": "Panel or department (e.g. Complete Blood Count, Lipid Profile, Liver Function, Kidney Function, Thyroid Profile, Vitamins & Minerals, Radiology & Imaging, Cardiology, Pathology, Medication / Prescription, General Clinical)",
      "value": "Measured numeric value OR concise qualitative finding text",
      "unit": "Unit from report (or empty string if qualitative/not applicable)",
      "normalRange": "Exact reference range printed in report, 'Qualitative Finding', or 'Not stated in report'",
      "status": "Normal" | "Low" | "High" | "Critical" | "Not Determined",
      "explanation": "One plain-language sentence explaining what this parameter or finding means.",
      "clinicalSignificance": "Objective interpretation compared with the report's reference range or clinical context."
    }
  ],
  "nutritionalInsights": [
    {
      "nutrient": "Only include if explicitly tested and below reference range",
      "status": "Borderline" | "Deficient",
      "deficiencyName": "Descriptive note based ONLY on lab value",
      "possibleCauses": ["General educational cause 1", "Cause 2"],
      "commonSymptoms": ["General symptom 1", "Symptom 2"],
      "recommendedFoods": ["Whole food 1", "Food 2", "Food 3"],
      "dietaryTips": "Safe general nutrition tip; advise consulting physician before supplements."
    }
  ],
  "recommendedSpecialist": "Most relevant medical specialist for these findings (or 'General Physician')",
  "suggestedQuestionsForDoctor": [
    "3 to 4 tailored questions the patient can ask their doctor based on these exact results."
  ],
  "actionableFollowUps": [
    "2 to 4 practical, non-prescriptive next steps."
  ]
}
`;
  }

  /**
   * Analyzes clinical text and/or multimodal image/PDF file from ANY medical report
   * @param {string} reportText - Extracted text from PDF, TXT, or OCR scan
   * @param {object} context - { patientName, patientAge, gender, reportType, filePath, mimeType, base64Data }
   * @returns {Promise<object>} Structured ReportAnalysisResult
   */
  async analyzeReport(reportText, context = {}) {
    const hasFile = Boolean(
      Buffer.isBuffer(context.fileBuffer) ||
      (context.filePath && fs.existsSync(context.filePath)) ||
      context.base64Data
    );
    const hasText = Boolean(reportText && reportText.trim().length > 0);

    if (!hasText && !hasFile) {
      return this.generateEmptyFallback(context);
    }

    let failureReason = 'Google Gemini API key not configured (requires server-side AIza... key).';

    // 1. Prefer Google Gemini (supports BOTH text AND direct multimodal Vision on images/PDFs)
    const googleKey = this.getGoogleGeminiKey(context.apiKey);
    if (googleKey) {
      try {
        const client = context.apiKey
          ? new GoogleGenAI({ apiKey: googleKey })
          : (this.aiClient || (this.aiClient = new GoogleGenAI({ apiKey: googleKey })));
        return await this.analyzeWithGemini(reportText, context, client);
      } catch (error) {
        failureReason = `Gemini API error: ${error.message}`;
        console.warn(`Gemini API call failed: ${error.message}. Trying fallback engine.`);
      }
    }

    // 2. Groq Cloud AI fallback when GROQ_API_KEY (gsk_...) is available and text exists
    const groqKey = this.getGroqKey(context.apiKey);
    if (groqKey && hasText) {
      try {
        return await this.analyzeWithGroq(reportText, context, groqKey);
      } catch (error) {
        failureReason = `AI provider authentication/request failed (${error.message}).`;
        console.warn(`Groq API call failed: ${error.message}. Engaging clinical rule-based fallback parser.`);
        return this.analyzeWithFallback(reportText, context, failureReason);
      }
    }

    // 3. Honest deterministic clinical fallback when no AI key succeeded
    return this.analyzeWithFallback(reportText || '', context, failureReason);
  }

  /**
   * Calls Groq Cloud AI with structured JSON output & universal clinical prompt
   */
  async analyzeWithGroq(reportText, context, groqKeyOverride = null) {
    const apiKey = groqKeyOverride || this.getGroqKey();
    const model = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
    const prompt = this.buildUniversalMedicalPrompt(reportText, context, false);

    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: 'You are a clinical medical report analyst for MediWise. Respond ONLY in valid JSON matching the requested schema.' },
          { role: 'user', content: prompt }
        ],
        response_format: { type: 'json_object' },
        temperature: 0.0
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Groq HTTP ${res.status}: ${errText}`);
    }

    const data = await res.json();
    const parsed = safeParseJsonResponse(data.choices?.[0]?.message?.content);

    const biomarkers = Array.isArray(parsed.biomarkers) ? parsed.biomarkers : [];
    const normalCount = biomarkers.filter(b => b.status === 'Normal').length;
    const abnormalCount = biomarkers.filter(b => b.status === 'Low' || b.status === 'High' || b.status === 'Critical').length;

    return {
      ...parsed,
      biomarkers,
      normalCount,
      abnormalCount,
      aiAvailable: true,
      aiStatusMessage: `Clinical synthesis generated via AI (${model})`,
      medicalDisclaimer: MANDATORY_DISCLAIMER,
      geminiModelUsed: `Groq Cloud (${model})`
    };
  }

  /**
   * Calls Google Gemini (multimodal image/PDF OR text) with structured JSON output
   */
  async analyzeWithGemini(reportText, context = {}, clientOverride = null) {
    const activeClient = clientOverride || this.aiClient;
    if (!activeClient) {
      throw new Error('Google GenAI client is not initialized');
    }
    const mimeType = (context.mimeType || '').toLowerCase();
    const isMultimodalMime = MULTIMODAL_MIME_TYPES.includes(mimeType);
    let base64Data = context.base64Data || null;

    if (!base64Data && isMultimodalMime && Buffer.isBuffer(context.fileBuffer)) {
      base64Data = context.fileBuffer.toString('base64');
    }
    if (!base64Data && isMultimodalMime && context.filePath && fs.existsSync(context.filePath)) {
      base64Data = fs.readFileSync(context.filePath).toString('base64');
    }

    const hasAttachment = Boolean(base64Data && isMultimodalMime);
    const prompt = this.buildUniversalMedicalPrompt(reportText, context, hasAttachment);

    const contents = hasAttachment
      ? [
          {
            inlineData: {
              data: base64Data,
              mimeType
            }
          },
          { text: prompt }
        ]
      : prompt;

    const envModel = (process.env.GEMINI_MODEL || '').trim();
    const configuredModel = envModel && !envModel.startsWith('openai/')
      ? envModel
      : 'gemini-3.5-flash-lite';
    const candidateModels = Array.from(
      new Set([configuredModel, 'gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-2.5-flash'])
    );

    let response = null;
    let modelUsed = configuredModel;
    let lastError = null;

    for (const modelCandidate of candidateModels) {
      try {
        response = await activeClient.models.generateContent({
          model: modelCandidate,
          contents,
          config: {
            temperature: 0.0,
            responseMimeType: 'application/json'
          }
        });
        modelUsed = modelCandidate;
        break;
      } catch (err) {
        lastError = err;
        console.warn(`Gemini model ${modelCandidate} failed: ${err.message}`);
        const status = err?.status || err?.code;
        if (status === 401 || status === 403 || String(err.message || '').includes('API_KEY_INVALID')) {
          break;
        }
      }
    }

    if (!response) {
      throw lastError || new Error('All Gemini model candidates failed');
    }

    const parsed = safeParseJsonResponse(response.text);

    // Compute counts
    const biomarkers = Array.isArray(parsed.biomarkers) ? parsed.biomarkers : [];
    const normalCount = biomarkers.filter(b => b.status === 'Normal').length;
    const abnormalCount = biomarkers.filter(b => b.status === 'Low' || b.status === 'High' || b.status === 'Critical').length;

    return {
      ...parsed,
      extractedText: typeof parsed.extractedText === 'string' ? parsed.extractedText.trim() : '',
      biomarkers,
      normalCount,
      abnormalCount,
      aiAvailable: true,
      aiStatusMessage: `Analyzed using Google Gemini (${modelUsed}${hasAttachment ? ' Multimodal Vision' : ''})`,
      medicalDisclaimer: MANDATORY_DISCLAIMER,
      geminiModelUsed: `${modelUsed} (Google Gemini API)`
    };
  }

  /**
   * Honest rule-based OCR extraction fallback when Gemini API is unavailable.
   * STRICT RULE: Never invents values, never invents reference ranges, and never assumes deficiencies.
   * Fully supports Markdown/pipe tables, key-value lines, and space-aligned lab reports.
   */
  analyzeWithFallback(reportText, context, fallbackReason) {
    const lines = reportText.split('\n').map(l => l.trim()).filter(Boolean);

    const CLINICAL_DICT = {
      'hemoglobin': { name: 'Hemoglobin (Hb)', category: 'Complete Blood Count', unit: 'g/dL', explanation: 'Protein in red blood cells that transports oxygen from lungs to body tissues.' },
      'wbc count': { name: 'WBC Count (Leukocytes)', category: 'Complete Blood Count', unit: '10³/µL', explanation: 'White blood cells essential for fighting infections and immune function.' },
      'wbc': { name: 'WBC Count (Leukocytes)', category: 'Complete Blood Count', unit: '10³/µL', explanation: 'White blood cells essential for fighting infections and immune function.' },
      'platelet count': { name: 'Platelet Count (Thrombocytes)', category: 'Complete Blood Count', unit: '10³/µL', explanation: 'Blood cell fragments that form clots to prevent and stop bleeding.' },
      'platelet': { name: 'Platelet Count (Thrombocytes)', category: 'Complete Blood Count', unit: '10³/µL', explanation: 'Blood cell fragments that form clots to prevent and stop bleeding.' },
      'rbc count': { name: 'RBC Count (Erythrocytes)', category: 'Complete Blood Count', unit: '10⁶/µL', explanation: 'Red blood cells that carry oxygen throughout the circulatory system.' },
      'rbc': { name: 'RBC Count (Erythrocytes)', category: 'Complete Blood Count', unit: '10⁶/µL', explanation: 'Red blood cells that carry oxygen throughout the circulatory system.' },
      'hematocrit': { name: 'Hematocrit (PCV)', category: 'Complete Blood Count', unit: '%', explanation: 'Proportion of total blood volume occupied by red blood cells.' },
      'mcv': { name: 'Mean Corpuscular Volume (MCV)', category: 'Complete Blood Count', unit: 'fL', explanation: 'Average physical size and volume of your red blood cells.' },
      'fasting blood glucose': { name: 'Fasting Blood Glucose', category: 'Metabolic & Glucose', unit: 'mg/dL', explanation: 'Measures blood sugar concentration after an overnight fasting period.' },
      'fasting blood sugar': { name: 'Fasting Blood Sugar', category: 'Metabolic & Glucose', unit: 'mg/dL', explanation: 'Measures blood sugar concentration after an overnight fasting period.' },
      'blood sugar': { name: 'Blood Sugar', category: 'Metabolic & Glucose', unit: 'mg/dL', explanation: 'Measures circulating blood glucose levels.' },
      'glucose': { name: 'Blood Glucose', category: 'Metabolic & Glucose', unit: 'mg/dL', explanation: 'Primary source of energy for the body\'s cells, transported via bloodstream.' },
      'hba1c': { name: 'HbA1c (Glycated Hemoglobin)', category: 'Metabolic & Glucose', unit: '%', explanation: 'Reflects average blood sugar control over the preceding 2 to 3 months.' },
      'total cholesterol': { name: 'Total Cholesterol', category: 'Lipid Profile', unit: 'mg/dL', explanation: 'Overall measurement of circulating cholesterol including LDL and HDL.' },
      'ldl': { name: 'LDL Cholesterol', category: 'Lipid Profile', unit: 'mg/dL', explanation: 'Low-density lipoprotein cholesterol ("bad cholesterol") associated with plaque buildup.' },
      'hdl': { name: 'HDL Cholesterol', category: 'Lipid Profile', unit: 'mg/dL', explanation: 'High-density lipoprotein cholesterol ("good cholesterol") that removes excess cholesterol.' },
      'triglycerides': { name: 'Triglycerides', category: 'Lipid Profile', unit: 'mg/dL', explanation: 'Type of blood fat (lipid) stored in fat cells used for energy between meals.' },
      'alt': { name: 'ALT (Alanine Aminotransferase / SGPT)', category: 'Liver Function', unit: 'U/L', explanation: 'Key liver enzyme released into the blood when liver cells are damaged.' },
      'ast': { name: 'AST (Aspartate Aminotransferase / SGOT)', category: 'Liver Function', unit: 'U/L', explanation: 'Enzyme found in liver and heart cells; elevated levels indicate tissue stress.' },
      'alkaline phosphatase': { name: 'Alkaline Phosphatase (ALP)', category: 'Liver Function', unit: 'U/L', explanation: 'Enzyme related to bile ducts in liver and active bone formation.' },
      'bilirubin': { name: 'Total Bilirubin', category: 'Liver Function', unit: 'mg/dL', explanation: 'Yellow pigment formed during the normal breakdown of red blood cells.' },
      'albumin': { name: 'Albumin', category: 'Liver Function', unit: 'g/dL', explanation: 'Major protein produced by liver that keeps fluid from leaking out of blood vessels.' },
      'creatinine': { name: 'Serum Creatinine', category: 'Kidney Function', unit: 'mg/dL', explanation: 'Waste product produced by muscle metabolism, filtered entirely by healthy kidneys.' },
      'blood urea nitrogen': { name: 'Blood Urea Nitrogen (BUN)', category: 'Kidney Function', unit: 'mg/dL', explanation: 'Measures urea nitrogen in blood, reflecting kidney function and protein metabolism.' },
      'bun': { name: 'Blood Urea Nitrogen (BUN)', category: 'Kidney Function', unit: 'mg/dL', explanation: 'Measures urea nitrogen in blood, reflecting kidney function and protein metabolism.' },
      'estimated gfr': { name: 'Estimated GFR (eGFR)', category: 'Kidney Function', unit: 'mL/min/1.73m²', explanation: 'Estimated rate at which the kidneys filter waste products from blood.' },
      'egfr': { name: 'Estimated GFR (eGFR)', category: 'Kidney Function', unit: 'mL/min/1.73m²', explanation: 'Estimated rate at which the kidneys filter waste products from blood.' },
      'tsh': { name: 'TSH (Thyroid Stimulating Hormone)', category: 'Thyroid Profile', unit: 'mIU/L', explanation: 'Pituitary hormone that regulates the thyroid gland\'s hormone production.' },
      '25-hydroxy vitamin d3': { name: '25-Hydroxy Vitamin D3', category: 'Vitamins & Minerals', unit: 'ng/mL', explanation: 'Measures circulating Vitamin D essential for calcium absorption, bone strength, and immunity.' },
      '25-hydroxy vitamin d': { name: '25-Hydroxy Vitamin D3', category: 'Vitamins & Minerals', unit: 'ng/mL', explanation: 'Measures circulating Vitamin D essential for calcium absorption, bone strength, and immunity.' },
      '25-oh vitamin d3': { name: '25-Hydroxy Vitamin D3', category: 'Vitamins & Minerals', unit: 'ng/mL', explanation: 'Measures circulating Vitamin D essential for calcium absorption, bone strength, and immunity.' },
      '25-oh vitamin d': { name: '25-Hydroxy Vitamin D3', category: 'Vitamins & Minerals', unit: 'ng/mL', explanation: 'Measures circulating Vitamin D essential for calcium absorption, bone strength, and immunity.' },
      'vitamin d3': { name: '25-Hydroxy Vitamin D3', category: 'Vitamins & Minerals', unit: 'ng/mL', explanation: 'Measures circulating Vitamin D essential for calcium absorption, bone strength, and immunity.' },
      'vitamin d': { name: '25-Hydroxy Vitamin D3', category: 'Vitamins & Minerals', unit: 'ng/mL', explanation: 'Measures circulating Vitamin D essential for calcium absorption, bone strength, and immunity.' },
      'vitamin b12': { name: 'Vitamin B12 (Cobalamin)', category: 'Vitamins & Minerals', unit: 'pg/mL', explanation: 'Water-soluble vitamin essential for red blood cell formation and neurological health.' },
      'folate': { name: 'Serum Folate (Vitamin B9)', category: 'Vitamins & Minerals', unit: 'ng/mL', explanation: 'B-vitamin important for red blood cell production and nervous system support.' },
      'magnesium': { name: 'Serum Magnesium', category: 'Vitamins & Minerals', unit: 'mg/dL', explanation: 'Essential mineral supporting nerve conduction, muscle relaxation, and sleep regulation.' },
      'serum iron': { name: 'Serum Iron', category: 'Iron Profile', unit: 'µg/dL', explanation: 'Measures circulating iron available for red blood cell hemoglobin synthesis.' },
      'ferritin': { name: 'Serum Ferritin', category: 'Iron Profile', unit: 'ng/mL', explanation: 'Protein that stores iron inside body cells, reflecting total iron reserves.' },
      'serum cortisol': { name: 'Serum Cortisol (Morning)', category: 'Stress & Endocrine', unit: 'µg/dL', explanation: 'Primary stress hormone regulating metabolism, sleep-wake cycles, and stress response.' },
      'cortisol': { name: 'Serum Cortisol (Morning)', category: 'Stress & Endocrine', unit: 'µg/dL', explanation: 'Primary stress hormone regulating metabolism, sleep-wake cycles, and stress response.' },
      'phq-9': { name: 'PHQ-9 Depression Screening', category: 'Mental Health & Psychology', unit: 'pts', explanation: 'Standard 9-item questionnaire assessing frequency of low mood and depressive symptoms.' },
      'phq9': { name: 'PHQ-9 Depression Screening', category: 'Mental Health & Psychology', unit: 'pts', explanation: 'Standard 9-item questionnaire assessing frequency of low mood and depressive symptoms.' },
      'gad-7': { name: 'GAD-7 Anxiety Screening', category: 'Mental Health & Psychology', unit: 'pts', explanation: 'Standard 7-item clinical scale evaluating generalized anxiety symptoms.' },
      'gad7': { name: 'GAD-7 Anxiety Screening', category: 'Mental Health & Psychology', unit: 'pts', explanation: 'Standard 7-item clinical scale evaluating generalized anxiety symptoms.' },
      'perceived stress': { name: 'Perceived Stress Scale (PSS)', category: 'Mental Health & Psychology', unit: 'pts', explanation: 'Measures how unpredictable, uncontrollable, or overloaded daily life feels.' }
    };

    function parseRange(rawRange) {
      if (!rawRange) return { normalRange: 'Not stated in report', minRef: null, maxRef: null };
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

    function evaluateStatus(numVal, minRef, maxRef, unit, normalRange) {
      if (isNaN(numVal) || (minRef === null && maxRef === null)) {
        return {
          status: 'Not Determined',
          clinicalSignificance: 'No reference range was explicitly detected on this line. Verify against your printed lab report.'
        };
      }
      if (minRef !== null && numVal < minRef) {
        const isCritical = numVal < minRef * 0.65;
        return {
          status: isCritical ? 'Critical' : 'Low',
          clinicalSignificance: `Measured value (${numVal} ${unit}) is below the report's printed reference range (${normalRange}). Discuss with your physician.`
        };
      }
      if (maxRef !== null && maxRef !== Infinity && numVal > maxRef) {
        const isCritical = numVal > maxRef * 1.5;
        return {
          status: isCritical ? 'Critical' : 'High',
          clinicalSignificance: `Measured value (${numVal} ${unit}) is above the report's printed reference range (${normalRange}). Discuss with your physician.`
        };
      }
      return {
        status: 'Normal',
        clinicalSignificance: `Measured value (${numVal} ${unit}) is within the report's printed reference range (${normalRange}).`
      };
    }

    const extractedBiomarkers = [];
    const nutritionalInsights = [];

    function pushNutritionalInsight(testName, status) {
      if (status !== 'Low' && status !== 'Critical') return;
      const lower = testName.toLowerCase();
      if (lower.includes('vitamin d') && !nutritionalInsights.some(n => n.nutrient === 'Vitamin D3')) {
        nutritionalInsights.push({
          nutrient: 'Vitamin D3',
          status: status === 'Critical' ? 'Deficient' : 'Borderline',
          deficiencyName: 'Low Vitamin D3 (Below Report Reference Range)',
          possibleCauses: ['Limited sunlight exposure', 'Dietary insufficiency', 'Absorption factors'],
          commonSymptoms: ['Fatigue', 'Bone or muscle discomfort', 'Reduced immunity'],
          recommendedFoods: ['Fortified milk and plant milks', 'Egg yolks', 'Sunlight-exposed mushrooms', 'Fatty fish'],
          dietaryTips: 'Value fell below your printed lab reference range. Discuss safe therapeutic supplementation with your physician.'
        });
      }
      if (lower.includes('vitamin b12') && !nutritionalInsights.some(n => n.nutrient === 'Vitamin B12')) {
        nutritionalInsights.push({
          nutrient: 'Vitamin B12',
          status: status === 'Critical' ? 'Deficient' : 'Borderline',
          deficiencyName: 'Low Vitamin B12 (Below Report Reference Range)',
          possibleCauses: ['Strict vegetarian diet without supplementation', 'Absorption factors'],
          commonSymptoms: ['Tingling or numbness in extremities', 'Fatigue', 'Cognitive fog'],
          recommendedFoods: ['Dairy products', 'Fortified cereals', 'Eggs'],
          dietaryTips: 'Discuss sublingual or oral B12 supplementation with your physician.'
        });
      }
      if (lower.includes('hemoglobin') && !nutritionalInsights.some(n => n.nutrient === 'Iron / Hemoglobin')) {
        nutritionalInsights.push({
          nutrient: 'Iron / Hemoglobin',
          status: status === 'Critical' ? 'Deficient' : 'Borderline',
          deficiencyName: 'Low Hemoglobin/Iron Marker (Below Report Reference Range)',
          possibleCauses: ['Low dietary iron', 'Absorption factors'],
          commonSymptoms: ['Fatigue', 'Reduced stamina', 'Pale skin'],
          recommendedFoods: ['Spinach', 'Lentils and beans', 'Pomegranate', 'Vitamin C-rich citrus'],
          dietaryTips: 'Value fell below your printed lab reference range. Consult your doctor for proper clinical evaluation.'
        });
      }
    }

    // 1. Process Markdown / Pipe Table rows (| Test | Result | Ref Range | Unit |)
    for (const line of lines) {
      if (line.startsWith('|') && line.endsWith('|')) {
        const cols = line.split('|').map(c => c.trim().replace(/^\*+|\*+$/g, '')).filter(c => c.length > 0);
        if (cols.length >= 2 && !cols[0].toLowerCase().includes('test') && !cols[0].includes('---')) {
          const rawName = cols[0];
          const rawVal = cols[1];
          const rawRange = cols.length >= 3 ? cols[2] : '';
          const rawUnit = cols.length >= 4 ? cols[3] : '';

          const numVal = parseFloat(rawVal);
          if (!isNaN(numVal)) {
            const lowerName = rawName.toLowerCase();
            const matchedKey = Object.keys(CLINICAL_DICT).find(k => lowerName.includes(k));
            const dictEntry = matchedKey ? CLINICAL_DICT[matchedKey] : null;

            const testName = dictEntry ? dictEntry.name : rawName;
            const category = dictEntry ? dictEntry.category : 'General Diagnostic Panel';
            const unit = rawUnit || (dictEntry ? dictEntry.unit : '');
            const explanation = dictEntry ? dictEntry.explanation : `Evaluates ${rawName} concentration.`;

            const { normalRange, minRef, maxRef } = parseRange(rawRange);
            const { status, clinicalSignificance } = evaluateStatus(numVal, minRef, maxRef, unit, normalRange);

            if (!extractedBiomarkers.some(b => b.name === testName)) {
              extractedBiomarkers.push({
                name: testName,
                category,
                value: numVal,
                unit,
                normalRange,
                status,
                explanation,
                clinicalSignificance
              });

              pushNutritionalInsight(testName, status);
            }
          }
        }
      }
    }

    // 2. Process Key-Value lines (longest keys first so "wbc count" matches before "wbc")
    const sortedDictEntries = Object.entries(CLINICAL_DICT).sort((a, b) => b[0].length - a[0].length);
    for (const [key, entry] of sortedDictEntries) {
      if (!extractedBiomarkers.some(b => b.name === entry.name)) {
        const regex = new RegExp(`(?:^|[\\s*-])(${key})(?:\\s*\\([^)]*\\))?[\\s*:]+([0-9]+\\.?[0-9]*)\\s*([a-zA-Z%µ/³⁶²^0-9\\-]+)?`, 'i');
        for (const line of lines) {
          if (!line.startsWith('|')) {
            const cleanLine = line.replace(/\*+/g, '').trim();
            const match = cleanLine.match(regex);
            if (match && match[2]) {
              const numVal = parseFloat(match[2]);
              const unit = match[3] || entry.unit;
              const remainder = cleanLine.slice((match.index || 0) + match[0].length);
              const { normalRange, minRef, maxRef } = parseRange(remainder);
              const { status, clinicalSignificance } = evaluateStatus(numVal, minRef, maxRef, unit, normalRange);

              extractedBiomarkers.push({
                name: entry.name,
                category: entry.category,
                value: numVal,
                unit,
                normalRange,
                status,
                explanation: entry.explanation,
                clinicalSignificance
              });
              pushNutritionalInsight(entry.name, status);
              break;
            }
          }
        }
      }
    }

    // 3. Classify document type accurately first so non-blood documents get tailored clinical extraction
    const lowerAll = reportText.toLowerCase();
    let detectedType = context.reportType;
    if (!detectedType || detectedType === 'Medical Report' || detectedType === 'Diagnostic Laboratory Report') {
      if (/\b(discharge\s+summary|date\s+of\s+admission|date\s+of\s+discharge|hospital\s+course)\b/i.test(lowerAll)) {
        detectedType = 'Discharge Summary';
      } else if (/\b(prescription|medications\s+advised|rx\b|\btab\b|\bcap\b|\bsyrup\b|twice\s+daily|once\s+daily)\b/i.test(lowerAll)) {
        detectedType = 'Prescription';
      } else if (/\b(mri|magnetic resonance)\b/i.test(lowerAll)) {
        detectedType = 'MRI';
      } else if (/\b(ct\s+scan|computed tomography|hrct|cect)\b/i.test(lowerAll)) {
        detectedType = 'CT Scan';
      } else if (/\b(x-ray|xray|radiograph|chest\s+pa|lateral\s+view)\b/i.test(lowerAll)) {
        detectedType = 'X-Ray';
      } else if (/\b(ultrasound|ultrasonography|usg|sonography|echocardiogram)\b/i.test(lowerAll)) {
        detectedType = 'Ultrasound';
      } else if (/\b(ecg|ekg|electrocardiogram|sinus rhythm|qrs|st-t)\b/i.test(lowerAll)) {
        detectedType = 'ECG';
      } else if (/\b(phq-?9|gad-?7|psychological|psychotherapy|counseling|cbt)\b/i.test(lowerAll)) {
        detectedType = 'Psychological Evaluation';
      } else if (extractedBiomarkers.length > 0) {
        detectedType = 'Blood Test';
      } else {
        detectedType = 'Medical Report';
      }
    }

    const isRadiology = ['X-Ray', 'MRI', 'CT Scan', 'Ultrasound'].includes(detectedType);
    const isEcg = detectedType === 'ECG';
    const isPrescription = detectedType === 'Prescription';
    const isDischarge = detectedType === 'Discharge Summary';

    // Extract structured clinical sections tailored to the detected document type
    const QUALITATIVE_SECTIONS = [
      {
        pattern: /^[-*]?\s*(?:presenting\s+symptoms|reported\s+symptoms|symptoms|chief\s+complaints)\s*[:\-]\s*(.+)$/i,
        name: 'Reported Symptoms',
        category: 'Clinical Presentation',
        normalRange: 'Patient Reported',
        explanation: 'Documented symptoms noted on the clinical form.',
        clinicalSignificance: 'Review symptom progression and triggers with your clinician.'
      },
      {
        pattern: /^[-*]?\s*(?:recommended\s+therap(?:y|ies)|psychological\s+therap(?:y|ies)|psychotherapy|therapy\s+plan|cbt\s+plan|counseling\s+plan)\s*[:\-]\s*(.+)$/i,
        name: 'Psychological Therapy Plan',
        category: 'Psychological Therapy & Care',
        normalRange: 'Therapeutic Plan',
        explanation: 'Structured counseling or therapy plan stated in your report.',
        clinicalSignificance: 'Review therapy schedule and progress milestones with your clinician.'
      },
      {
        pattern: /^[-*]?\s*(?:findings|clinical\s+findings|observations)\s*[:\-]\s*(.+)$/i,
        name: isRadiology ? `${detectedType} Findings` : isEcg ? 'ECG Waveforms / Findings' : 'Key Findings',
        category: isRadiology ? 'Radiology & Imaging' : isEcg ? 'Cardiac Diagnostics' : 'Clinical Findings',
        normalRange: 'Qualitative Finding',
        explanation: 'Direct observation transcribed verbatim from your diagnostic report.',
        clinicalSignificance: 'Discuss these findings alongside physical examination with your doctor.'
      },
      {
        pattern: /^[-*]?\s*(?:impression|conclusion|clinical\s+impression|psychological\s+assessment|mental\s+health\s+impression)\s*[:\-]\s*(.+)$/i,
        name: isRadiology ? `${detectedType} Impression` : isEcg ? 'ECG Impression' : 'Clinical Impression',
        category: isRadiology ? 'Radiology & Imaging' : isEcg ? 'Cardiac Diagnostics' : (detectedType === 'Psychological Evaluation' ? 'Mental Health & Psychology' : 'Clinical Assessment'),
        normalRange: 'Qualitative Finding',
        explanation: 'Summary impression explicitly stated in the source document.',
        clinicalSignificance: 'Use this printed impression to guide follow-up specialist consultation.'
      },
      {
        pattern: /^[-*]?\s*(?:final\s+diagnosis|diagnosis|primary\s+diagnosis)\s*[:\-]\s*(.+)$/i,
        name: 'Documented Diagnosis',
        category: isPrescription ? 'Prescription Details' : isDischarge ? 'Discharge Record' : 'Clinical Assessment',
        normalRange: 'Stated Diagnosis',
        explanation: 'Diagnosis explicitly recorded by the attending clinician in the report.',
        clinicalSignificance: 'Clarify ongoing management and follow-up goals with your clinician.'
      },
      {
        pattern: /^[-*]?\s*(?:hospital\s+course|clinical\s+course|treatment\s+given|procedure)\s*[:\-]\s*(.+)$/i,
        name: 'Hospital / Treatment Course',
        category: 'Discharge Record',
        normalRange: 'Clinical Record',
        explanation: 'Summary of care provided during hospitalization as written in the discharge summary.',
        clinicalSignificance: 'Retain this record for post-discharge outpatient review.'
      }
    ];

    // Capture ECG quantitative waveform lines (Rate, PR, QRS, QTc) if present
    if (isEcg) {
      const ecgMetrics = [
        { rx: /\bventricular\s*rate\s*[:\-]\s*([0-9]+\s*bpm)/i, name: 'Ventricular Rate', exp: 'Heart beats per minute recorded on ECG.' },
        { rx: /\bpr\s*interval\s*[:\-]\s*([0-9]+\s*ms)/i, name: 'PR Interval', exp: 'Conduction time between atria and ventricles.' },
        { rx: /\bqrs\s*duration\s*[:\-]\s*([0-9]+\s*ms)/i, name: 'QRS Duration', exp: 'Duration of ventricular depolarization.' },
        { rx: /\bqtc\s*[:\-]\s*([0-9]+\s*ms)/i, name: 'QTc Interval', exp: 'Heart-rate corrected ventricular repolarization interval.' }
      ];
      for (const em of ecgMetrics) {
        const m = reportText.match(em.rx);
        if (m && m[1] && !extractedBiomarkers.some(b => b.name === em.name)) {
          extractedBiomarkers.push({
            name: em.name,
            category: 'Cardiac Diagnostics',
            value: m[1].trim(),
            unit: '',
            normalRange: 'Qualitative / ECG Metric',
            status: 'Not Determined',
            explanation: em.exp,
            clinicalSignificance: 'Interpreted together with ECG waveform impression by a physician.'
          });
        }
      }
    }

    // Capture numbered or bulleted prescribed medicines on prescriptions
    if (isPrescription || isDischarge) {
      lines.forEach((line, idx) => {
        const cleanLine = line.replace(/\*+/g, '').trim();
        const rxLineMatch = cleanLine.match(/^(?:\d+[.)]\s*|-?\s*(?:Tab\.?|Cap\.?|Syrup|Inj\.?|Drops|Spray)\b)(.+)$/i);
        if (rxLineMatch || /\b(?:mg|mcg|ml|tablet|capsule|spray|twice daily|once daily)\b/i.test(cleanLine)) {
          if (!/^(?:patient|date|age|dr\.?|diagnosis|follow-up|medications\s+advised)\b/i.test(cleanLine)) {
            extractedBiomarkers.push({
              name: `Medication Item ${extractedBiomarkers.filter(b => b.category === 'Prescribed Medications').length + 1}`,
              category: 'Prescribed Medications',
              value: cleanLine.replace(/^\d+[.)]\s*/, ''),
              unit: '',
              normalRange: 'As Prescribed',
              status: 'Not Determined',
              explanation: 'Medication entry extracted verbatim from your prescription.',
              clinicalSignificance: 'Verify exact dose, frequency, and duration with your prescribing doctor or pharmacist.'
            });
          }
        }
      });
    }

    for (const line of lines) {
      const cleanLine = line.replace(/\*+/g, '').trim();
      for (const sec of QUALITATIVE_SECTIONS) {
        const m = cleanLine.match(sec.pattern);
        if (m && m[1] && !extractedBiomarkers.some(b => b.name === sec.name)) {
          const valStr = m[1].trim();
          const abnormalPattern = /\b(fracture|bulge|stenosis|effusion|mass|lesion|consolidation|fatty|enlarged|hepatomegaly|abnormal|elevated)\b/i;
          const clauses = valStr.split(/[.;]+/).map((s) => s.trim()).filter(Boolean);
          const hasAbnormalImaging = clauses.some(
            (clause) => abnormalPattern.test(clause) && !/\b(?:no|without|negative\s+for|unremarkable|clear|absent)\b/i.test(clause)
          );
          const isNormalClause = /\b(normal\s+sinus\s+rhythm|unremarkable|no\s+acute)\b/i.test(valStr) && !hasAbnormalImaging;
          extractedBiomarkers.push({
            name: sec.name,
            category: sec.category,
            value: valStr,
            unit: '',
            normalRange: sec.normalRange,
            status: hasAbnormalImaging ? 'High' : (isNormalClause ? 'Normal' : 'Not Determined'),
            explanation: sec.explanation,
            clinicalSignificance: sec.clinicalSignificance
          });
        }
      }
    }

    // Extract explicit recommendations / discharge advice / follow-up lines directly from the source report
    const extractedFollowUps = [];
    for (const line of lines) {
      const cleanLine = line.replace(/\*+/g, '').trim();
      const recMatch = cleanLine.match(/^(?:recommendation|recommendations|discharge\s+advice|advice|follow-up|comments)\s*[:\-]\s*(.+)$/i);
      if (recMatch && recMatch[1]) {
        extractedFollowUps.push(recMatch[1].trim());
      }
    }

    const normalCount = extractedBiomarkers.filter(b => b.status === 'Normal').length;
    const abnormalCount = extractedBiomarkers.filter(b => b.status === 'Low' || b.status === 'High' || b.status === 'Critical').length;
    const hasCritical = extractedBiomarkers.some(b => b.status === 'Critical');
    const hasPsychContext = detectedType === 'Psychological Evaluation';

    let riskAssessment = 'Low Risk';
    if (hasCritical || abnormalCount >= 3) {
      riskAssessment = 'High Risk Attention Needed';
    } else if (abnormalCount > 0) {
      riskAssessment = 'Moderate Risk';
    }

    let recommendedSpecialist = 'General Physician';
    if (hasPsychContext) {
      recommendedSpecialist = 'Clinical Psychologist / Psychiatrist';
    } else if (detectedType === 'X-Ray' || detectedType === 'MRI') {
      recommendedSpecialist = 'Orthopedic / Spine Specialist';
    } else if (detectedType === 'ECG') {
      recommendedSpecialist = 'Cardiologist';
    } else if (detectedType === 'Ultrasound' && /liver|gallbladder|hepatomegaly/i.test(reportText)) {
      recommendedSpecialist = 'Gastroenterologist / General Physician';
    } else if (hasCritical) {
      recommendedSpecialist = 'Endocrinologist / General Physician';
    }

    const suggestedQuestionsForDoctor = hasPsychContext
      ? [
          'How do my physical lab markers interact with my mood, stress, and sleep symptoms?',
          'Which structured psychological therapy schedule is best suited for my goals?',
          'How often should we re-evaluate my screening scores to track therapy progress?'
        ]
      : [
          `Could you walk me through these ${detectedType} findings alongside my symptoms and medical history?`,
          'Are any follow-up tests, imaging views, or specialist reviews recommended based on this report?'
        ];

    const overallHealthSummary = extractedBiomarkers.length > 0
      ? `Extracted ${extractedBiomarkers.length} clinical item(s) from this ${detectedType} report. ${abnormalCount > 0 ? `${abnormalCount} finding(s) warrant clinician review based on stated ranges or clinical observations.` : 'Review the extracted report text and structured details below with your physician.'}`
      : `OCR extracted ${reportText.trim().length} characters from this ${detectedType} document, but AI interpretation is unavailable right now and no standard structured fields matched automatically. Review the full extracted text below directly with your physician.`;

    const defaultFollowUps = [
      'Share your complete uploaded report with a qualified healthcare professional.',
      'Discuss these extracted findings alongside your medical history at your next visit.'
    ];

    return {
      reportType: detectedType,
      overallHealthSummary,
      riskAssessment,
      biomarkers: extractedBiomarkers,
      normalCount,
      abnormalCount,
      nutritionalInsights,
      recommendedSpecialist,
      suggestedQuestionsForDoctor,
      actionableFollowUps: extractedFollowUps.length > 0 ? [...extractedFollowUps, ...defaultFollowUps] : defaultFollowUps,
      aiAvailable: false,
      aiStatusMessage: `AI interpretation unavailable (${fallbackReason || 'Gemini AI key not configured'}). Showing direct OCR & rule-based extraction only.`,
      medicalDisclaimer: MANDATORY_DISCLAIMER,
      geminiModelUsed: 'MediWise Clinical Parser (AI Unavailable)'
    };
  }

  generateEmptyFallback(context) {
    return {
      reportType: context.reportType || 'Medical Report',
      overallHealthSummary: 'No legible clinical text could be extracted from this document. Please ensure the uploaded file is a clear scan or digital document, or paste the text directly into the "Paste Lab Report Text" tab.',
      riskAssessment: 'Low Risk',
      biomarkers: [],
      normalCount: 0,
      abnormalCount: 0,
      nutritionalInsights: [],
      recommendedSpecialist: 'General Physician',
      suggestedQuestionsForDoctor: ['Please review my physical laboratory printout directly.'],
      actionableFollowUps: ['Re-upload a clearer image or digital PDF version of this laboratory report, or paste the text directly.'],
      medicalDisclaimer: MANDATORY_DISCLAIMER,
      geminiModelUsed: 'MediWise Clinical Diagnostics Engine'
    };
  }
}

module.exports = new GeminiService();
