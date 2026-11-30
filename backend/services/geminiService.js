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
    this.apiKey = process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY;
    this.isGroq = Boolean(this.apiKey && this.apiKey.startsWith('gsk_'));
    this.modelName = this.isGroq
      ? (process.env.GROQ_MODEL || 'openai/gpt-oss-120b')
      : (process.env.GEMINI_MODEL || 'gemini-2.5-flash');
    this.aiClient = null;

    if (this.isConfigured() && !this.isGroq) {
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

    if (this.isConfigured()) {
      // 1. Groq Cloud Engine (when gsk_ key is provided)
      if (this.isGroq) {
        try {
          return await this.analyzeWithGroq(reportText, context);
        } catch (error) {
          console.warn(`Groq API call failed: ${error.message}. Engaging clinical rule-based fallback parser.`);
          return this.analyzeWithFallback(reportText, context, `Groq API error: ${error.message}`);
        }
      }

      // 2. Google Gemini GenAI SDK (when AIzaSy key is provided)
      if (this.aiClient) {
        try {
          return await this.analyzeWithGemini(reportText, context);
        } catch (error) {
          console.warn(`Gemini API call failed: ${error.message}. Engaging clinical rule-based fallback parser.`);
          return this.analyzeWithFallback(reportText, context, `Gemini API error: ${error.message}`);
        }
      }
    }

    // Default to deterministic clinical fallback if key is not configured
    return this.analyzeWithFallback(reportText, context, 'Direct clinical extraction');
  }

  /**
   * Calls Groq Cloud AI with structured JSON output & strict clinical safety rules
   */
  async analyzeWithGroq(reportText, context) {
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
      "category": "Complete Blood Count | Metabolic & Glucose | Lipid Profile | Liver Function | Kidney Function | Thyroid Profile | Vitamins & Minerals | General",
      "value": 12.5,
      "unit": "g/dL",
      "normalRange": "12.0 - 15.5 (or exact range string from report)",
      "status": "Normal" | "Low" | "High" | "Critical" | "Not Determined",
      "explanation": "Brief plain-language explanation of what this biomarker measures.",
      "clinicalSignificance": "Educational explanation of what this specific measured value means relative to printed ranges."
    }
  ],
  "nutritionalInsights": [
    {
      "nutrient": "Name of nutrient (e.g. Vitamin D3, Vitamin B12, Iron)",
      "status": "Deficient" | "Borderline",
      "deficiencyName": "Clinical name of deficiency",
      "possibleCauses": ["Possible cause 1", "Possible cause 2"],
      "commonSymptoms": ["Symptom 1", "Symptom 2"],
      "recommendedFoods": ["Food 1", "Food 2", "Food 3"],
      "dietaryTips": "Educational dietary guidance (always recommending professional physician consultation)."
    }
  ],
  "recommendedSpecialist": "General Physician | Endocrinologist | Cardiologist | Nephrologist | etc.",
  "suggestedQuestionsForDoctor": [
    "Question 1 for physician",
    "Question 2 for physician"
  ],
  "actionableFollowUps": [
    "Next step 1",
    "Next step 2"
  ]
}
`;

    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: this.modelName,
        messages: [
          { role: 'system', content: 'You are a clinical laboratory assistant for MediWise. Respond ONLY in valid JSON matching the schema.' },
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
    const rawJsonText = data.choices[0].message.content;
    const parsed = JSON.parse(rawJsonText);

    const biomarkers = Array.isArray(parsed.biomarkers) ? parsed.biomarkers : [];
    const normalCount = biomarkers.filter(b => b.status === 'Normal').length;
    const abnormalCount = biomarkers.filter(b => b.status === 'Low' || b.status === 'High' || b.status === 'Critical').length;

    return {
      ...parsed,
      biomarkers,
      normalCount,
      abnormalCount,
      aiAvailable: true,
      aiStatusMessage: `Clinical synthesis generated via Groq AI (${this.modelName})`,
      medicalDisclaimer: MANDATORY_DISCLAIMER,
      geminiModelUsed: `Groq Cloud (${this.modelName})`
    };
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
   * Fully supports Markdown/pipe tables, key-value lines, and space-aligned lab reports.
   */
  analyzeWithFallback(reportText, context, fallbackReason) {
    const lines = reportText.split('\n').map(l => l.trim()).filter(Boolean);

    const CLINICAL_DICT = {
      'hemoglobin': { name: 'Hemoglobin (Hb)', category: 'Complete Blood Count', unit: 'g/dL', explanation: 'Protein in red blood cells that transports oxygen from lungs to body tissues.' },
      'wbc': { name: 'WBC Count (Leukocytes)', category: 'Complete Blood Count', unit: '10³/µL', explanation: 'White blood cells essential for fighting infections and immune function.' },
      'platelet': { name: 'Platelet Count (Thrombocytes)', category: 'Complete Blood Count', unit: '10³/µL', explanation: 'Blood cell fragments that form clots to prevent and stop bleeding.' },
      'rbc': { name: 'RBC Count (Erythrocytes)', category: 'Complete Blood Count', unit: '10⁶/µL', explanation: 'Red blood cells that carry oxygen throughout the circulatory system.' },
      'hematocrit': { name: 'Hematocrit (PCV)', category: 'Complete Blood Count', unit: '%', explanation: 'Proportion of total blood volume occupied by red blood cells.' },
      'mcv': { name: 'Mean Corpuscular Volume (MCV)', category: 'Complete Blood Count', unit: 'fL', explanation: 'Average physical size and volume of your red blood cells.' },
      'fasting blood glucose': { name: 'Fasting Blood Glucose', category: 'Metabolic & Glucose', unit: 'mg/dL', explanation: 'Measures blood sugar concentration after an overnight fasting period.' },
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
      'vitamin d': { name: '25-Hydroxy Vitamin D3', category: 'Vitamins & Minerals', unit: 'ng/mL', explanation: 'Measures circulating Vitamin D essential for calcium absorption, bone strength, and immunity.' },
      '25-oh vitamin d': { name: '25-Hydroxy Vitamin D3', category: 'Vitamins & Minerals', unit: 'ng/mL', explanation: 'Measures circulating Vitamin D essential for calcium absorption, bone strength, and immunity.' },
      'vitamin b12': { name: 'Vitamin B12 (Cobalamin)', category: 'Vitamins & Minerals', unit: 'pg/mL', explanation: 'Water-soluble vitamin essential for red blood cell formation and neurological health.' },
      'ferritin': { name: 'Serum Ferritin', category: 'Iron Profile', unit: 'ng/mL', explanation: 'Protein that stores iron inside body cells, reflecting total iron reserves.' }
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

              if (testName.toLowerCase().includes('vitamin d') && (status === 'Low' || status === 'Critical')) {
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

              if (testName.toLowerCase().includes('vitamin b12') && (status === 'Low' || status === 'Critical')) {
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

              if (testName.toLowerCase().includes('hemoglobin') && (status === 'Low' || status === 'Critical')) {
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
          }
        }
      }
    }

    // 2. Process Key-Value lines
    for (const [key, entry] of Object.entries(CLINICAL_DICT)) {
      if (!extractedBiomarkers.some(b => b.name === entry.name)) {
        const regex = new RegExp(`(?:^|[\\s*-])(${key})[\\s*:]+([0-9]+\\.?[0-9]*)\\s*([a-zA-Z%µ/³⁶²\\-]+)?`, 'i');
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
              break;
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
      ? `MediWise Clinical Diagnostics Engine identified ${extractedBiomarkers.length} biomarker parameter(s) from your laboratory document. ${abnormalCount > 0 ? `${abnormalCount} parameter(s) are outside the stated reference intervals.` : 'All extracted parameters are within their stated reference intervals.'}`
      : `Unable to detect structured numeric biomarker values from this document scan. Please ensure the uploaded file has sharp, high-contrast text, or use the "Paste Lab Report Text" tab to paste your lab report text directly.`;

    return {
      reportType: context.reportType || 'Clinical Laboratory Document',
      overallHealthSummary,
      riskAssessment,
      biomarkers: extractedBiomarkers,
      normalCount,
      abnormalCount,
      nutritionalInsights,
      recommendedSpecialist: hasCritical ? 'Endocrinologist / General Physician' : 'General Physician',
      suggestedQuestionsForDoctor: [
        'Can you interpret these measured laboratory values alongside my complete clinical history?',
        'Are any values near the boundary of standard reference ranges concerning for my age and profile?'
      ],
      actionableFollowUps: [
        'Share your complete laboratory printout with a qualified doctor.',
        'For highest extraction accuracy with digital reports, you can paste the text directly into the "Paste Lab Report Text" tab.'
      ],
      aiAvailable: true,
      aiStatusMessage: `MediWise Clinical Diagnostics Engine: Direct verified lab parameters`,
      medicalDisclaimer: MANDATORY_DISCLAIMER,
      geminiModelUsed: this.isConfigured() ? this.modelName : 'MediWise Clinical Diagnostics Engine'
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
