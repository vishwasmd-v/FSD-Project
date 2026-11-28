import { ReportAnalysisResult } from "@/types";

export const sampleReports: ReportAnalysisResult[] = [
  {
    id: "rep-001",
    fileName: "Comprehensive_Blood_Panel_and_Vitamins.pdf",
    fileSize: "1.4 MB",
    uploadDate: "2026-11-20",
    patientName: "Kanta Sharma",
    patientAge: 68,
    reportType: "Hematology & Vitamin Deficiency Screen",
    overallHealthSummary: "The report indicates significant Vitamin D3 deficiency and moderate microcytic anemia (low Hemoglobin and Serum Ferritin). Blood sugar and renal markers are currently within stable limits.",
    riskAssessment: "Moderate Risk",
    normalCount: 8,
    abnormalCount: 4,
    biomarkers: [
      {
        name: "Hemoglobin (Hb)",
        category: "Complete Blood Count",
        value: 10.2,
        unit: "g/dL",
        normalRange: "12.0 - 15.5",
        status: "Low",
        explanation: "Hemoglobin is the protein in red blood cells that transports oxygen throughout your body.",
        clinicalSignificance: "Mild-to-moderate anemia. Can cause feelings of fatigue, cold hands/feet, weakness, and shortness of breath during exertion."
      },
      {
        name: "Serum Ferritin (Iron Stores)",
        category: "Iron Profile",
        value: 14.5,
        unit: "ng/mL",
        normalRange: "20.0 - 200.0",
        status: "Low",
        explanation: "Ferritin measures the total amount of iron stored inside your body's tissues.",
        clinicalSignificance: "Depleted iron reserves, leading to iron-deficiency anemia. Usually caused by dietary insufficiency or slow absorption."
      },
      {
        name: "25-Hydroxy Vitamin D3",
        category: "Vitamins & Minerals",
        value: 11.8,
        unit: "ng/mL",
        normalRange: "30.0 - 100.0",
        status: "Critical",
        explanation: "Vitamin D is crucial for absorbing calcium, keeping bones strong, and maintaining immune defense.",
        clinicalSignificance: "Severe Vitamin D deficiency. Can lead to bone thinning (osteopenia/osteoporosis), muscle aches, and joint discomfort."
      },
      {
        name: "Vitamin B12 (Cobalamin)",
        category: "Vitamins & Minerals",
        value: 172,
        unit: "pg/mL",
        normalRange: "211 - 911",
        status: "Low",
        explanation: "Vitamin B12 supports nerve function, brain health, and red blood cell production.",
        clinicalSignificance: "Sub-optimal B12. Common in vegetarian diets or elderly individuals with reduced stomach acid. May cause tingling sensations in hands/feet."
      },
      {
        name: "Total Leukocyte Count (WBC)",
        category: "Complete Blood Count",
        value: 6800,
        unit: "cells/mcL",
        normalRange: "4,000 - 11,000",
        status: "Normal",
        explanation: "White blood cells defend your body against viral, bacterial, and fungal infections.",
        clinicalSignificance: "Healthy immune response; no active severe infection detected."
      },
      {
        name: "Platelet Count",
        category: "Complete Blood Count",
        value: 245000,
        unit: "/mcL",
        normalRange: "150,000 - 450,000",
        status: "Normal",
        explanation: "Platelets are microscopic cells that help blood clot to stop bleeding from cuts and injuries.",
        clinicalSignificance: "Normal clotting capability."
      },
      {
        name: "Serum Creatinine",
        category: "Kidney Function",
        value: 0.85,
        unit: "mg/dL",
        normalRange: "0.60 - 1.20",
        status: "Normal",
        explanation: "Creatinine is a waste product filtered out by healthy kidneys.",
        clinicalSignificance: "Kidney filtration function is healthy and normal."
      },
      {
        name: "Fasting Blood Sugar (Glucose)",
        category: "Metabolic Profile",
        value: 94,
        unit: "mg/dL",
        normalRange: "70 - 99",
        status: "Normal",
        explanation: "Measures circulating glucose levels after an overnight fast.",
        clinicalSignificance: "Optimal glucose metabolism; no signs of active diabetes."
      }
    ],
    nutritionalInsights: [
      {
        nutrient: "Vitamin D3",
        status: "Deficient",
        deficiencyName: "Hypovitaminosis D",
        possibleCauses: [
          "Limited safe sunlight exposure",
          "Reduced skin synthesis in older age",
          "Low dietary intake of fortified foods or fatty fish"
        ],
        commonSymptoms: [
          "Bone and lower back aches",
          "Muscle fatigue and weakness",
          "Frequent colds or low immunity"
        ],
        recommendedFoods: [
          "Fortified milk, yogurt, and plant milks",
          "Egg yolks",
          "Sun-exposed mushrooms",
          "Fortified cereals",
          "Doctor-prescribed oral Cholecalciferol supplements (e.g. 60,000 IU weekly)"
        ],
        dietaryTips: "Spend 15-20 minutes in morning sunlight (between 8:00 AM - 10:00 AM) with arms/legs exposed when comfortable."
      },
      {
        nutrient: "Iron & Ferritin",
        status: "Deficient",
        deficiencyName: "Iron Deficiency Anemia",
        possibleCauses: [
          "Inadequate intake of iron-rich greens and legumes",
          "Tea or coffee consumption immediately after meals (inhibits iron absorption)",
          "Low stomach acid in seniors reducing bioavailability"
        ],
        commonSymptoms: [
          "Tiredness after minor exertion",
          "Pale skin or inner eyelids",
          "Brittle nails and cold extremities"
        ],
        recommendedFoods: [
          "Spinach, fenugreek (methi), beetroot, and dark leafy greens",
          "Lentils, chickpeas, kidney beans, and sprouted moong",
          "Jaggery (gur) with roasted black chana",
          "Pomegranate, dates, figs, and raisins",
          "Citrus fruits (Lemon, Oranges) rich in Vitamin C to boost iron absorption"
        ],
        dietaryTips: "Always pair iron-rich meals with Vitamin C (e.g., squeeze fresh lemon juice over lentils) to increase plant iron absorption by up to 300%."
      },
      {
        nutrient: "Vitamin B12",
        status: "Borderline",
        deficiencyName: "Cobalamin Insufficiency",
        possibleCauses: [
          "Strict plant-based or vegetarian diet lacking fortified dairy",
          "Long-term use of antacid or metformin medications",
          "Age-related atrophic gastritis"
        ],
        commonSymptoms: [
          "Brain fog and memory lapses",
          "Pins-and-needles sensation in fingers or toes",
          "Sore or swollen tongue"
        ],
        recommendedFoods: [
          "Paneer (cottage cheese), fresh yogurt, and cow's milk",
          "Fortified nutritional yeast",
          "Fortified breakfast oats or soy milk",
          "Sublingual B12 (Methylcobalamin) supplements as advised by physician"
        ],
        dietaryTips: "Have a cup of fresh probiotic yogurt or paneer daily to support gut absorption and natural B-vitamin synthesis."
      }
    ],
    recommendedSpecialist: "Internal Medicine / General Physician or Endocrinologist",
    suggestedQuestionsForDoctor: [
      "Should I start a weekly oral Vitamin D3 60,000 IU course and for how many weeks?",
      "Would oral iron supplements with Vitamin C be better than dietary changes alone?",
      "Does my current medication interfere with iron or B12 absorption?",
      "When should I repeat the complete blood count to check if hemoglobin has recovered?"
    ],
    actionableFollowUps: [
      "Schedule follow-up consultation with your primary physician within 7-10 days.",
      "Avoid drinking black tea or espresso coffee for at least 1 hour before and after meals.",
      "Get daily 15-minute gentle morning sun exposure.",
      "Re-test Hemoglobin and Vitamin D in 8-12 weeks to monitor improvement."
    ],
    medicalDisclaimer: "MedWise AI provides simplified educational health insights and is NOT a substitute for formal clinical diagnosis or physician prescription. Always consult your qualified healthcare practitioner before beginning or changing any medical treatment or supplement regimen."
  },
  {
    id: "rep-002",
    fileName: "Lipid_and_Diabetic_Health_Check.pdf",
    fileSize: "920 KB",
    uploadDate: "2026-11-22",
    patientName: "Ramesh Sharma",
    patientAge: 71,
    reportType: "Metabolic & Cardiovascular Risk Profile",
    overallHealthSummary: "The report shows elevated HbA1c (7.6%) and borderline high LDL cholesterol and triglycerides. Kidney and electrolyte markers remain well-balanced.",
    riskAssessment: "High Risk Attention Needed",
    normalCount: 7,
    abnormalCount: 3,
    biomarkers: [
      {
        name: "Glycated Hemoglobin (HbA1c)",
        category: "Diabetic Monitoring",
        value: 7.6,
        unit: "%",
        normalRange: "< 5.7 (Normal), 5.7 - 6.4 (Pre-diabetes)",
        status: "High",
        explanation: "HbA1c reflects your average blood sugar levels over the past 2 to 3 months.",
        clinicalSignificance: "Above diabetic target range (>7.0%). Suggests current medication dosage or dietary carbohydrate intake needs review with your diabetologist."
      },
      {
        name: "Fasting Blood Glucose",
        category: "Diabetic Monitoring",
        value: 148,
        unit: "mg/dL",
        normalRange: "70 - 100",
        status: "High",
        explanation: "Blood glucose concentration after at least 8 hours of overnight fasting.",
        clinicalSignificance: "Elevated fasting blood sugar indicating insulin resistance."
      },
      {
        name: "Low-Density Lipoprotein (LDL - 'Bad Cholesterol')",
        category: "Lipid Profile",
        value: 142,
        unit: "mg/dL",
        normalRange: "< 100 (Optimal)",
        status: "High",
        explanation: "LDL collects in the walls of blood vessels, contributing to plaque buildup and atherosclerosis.",
        clinicalSignificance: "Elevated LDL increases long-term risk of heart disease and vascular narrowing. Statin therapy or dose adjustment may be evaluated."
      },
      {
        name: "High-Density Lipoprotein (HDL - 'Good Cholesterol')",
        category: "Lipid Profile",
        value: 48,
        unit: "mg/dL",
        normalRange: "> 40 (Men), > 50 (Women)",
        status: "Normal",
        explanation: "HDL helps remove other forms of cholesterol from your bloodstream back to the liver.",
        clinicalSignificance: "Protective cardiovascular level is currently adequate."
      },
      {
        name: "Serum Triglycerides",
        category: "Lipid Profile",
        value: 195,
        unit: "mg/dL",
        normalRange: "< 150",
        status: "High",
        explanation: "Triglycerides are the main form of stored body fat derived from excess calories and simple carbohydrates.",
        clinicalSignificance: "Mildly elevated; linked with refined sugars, trans fats, and sedentary lifestyle."
      },
      {
        name: "Estimated GFR (eGFR)",
        category: "Kidney Function",
        value: 82,
        unit: "mL/min/1.73m²",
        normalRange: "> 60",
        status: "Normal",
        explanation: "Estimates the filtering capacity of your kidneys.",
        clinicalSignificance: "Stable kidney function with no signs of chronic diabetic nephropathy."
      }
    ],
    nutritionalInsights: [
      {
        nutrient: "Dietary Soluble Fiber",
        status: "Deficient",
        deficiencyName: "Inadequate Soluble Fiber",
        possibleCauses: [
          "High proportion of refined flours (maida), white rice, and processed bakery snacks",
          "Low intake of raw salads, flax seeds, and whole grains"
        ],
        commonSymptoms: [
          "Post-meal sugar spikes",
          "Sluggish digestion and constipation",
          "Elevated LDL and triglyceride levels"
        ],
        recommendedFoods: [
          "Oats, barley, and whole wheat daliya",
          "Fenugreek seeds (methi dana soaked overnight)",
          "Psyllium husk (Isabgol) before bedtime",
          "Lentils, beans, apples, and green salads"
        ],
        dietaryTips: "Drink 1 glass of water with 1 teaspoon soaked fenugreek seeds every morning to naturally improve insulin sensitivity."
      },
      {
        nutrient: "Omega-3 Fatty Acids",
        status: "Borderline",
        deficiencyName: "Essential Fatty Acid Imbalance",
        possibleCauses: [
          "High reliance on refined cooking oils high in Omega-6 (palm oil, sunflower)",
          "Low intake of walnuts, chia seeds, or fatty fish"
        ],
        commonSymptoms: [
          "Chronic low-grade inflammation",
          "High serum triglycerides",
          "Joint stiffness in mornings"
        ],
        recommendedFoods: [
          "Walnuts (4-5 halves daily)",
          "Flaxseeds (ground) and Chia seeds",
          "Mustard oil or Cold-pressed olive oil in moderation"
        ],
        dietaryTips: "Sprinkle 1 tablespoon of ground flaxseed over morning oats or curd."
      }
    ],
    recommendedSpecialist: "Diabetologist / Cardiologist",
    suggestedQuestionsForDoctor: [
      "Is my current diabetic medication dosage sufficient or does it need adjustment given the HbA1c of 7.6%?",
      "Would adding or adjusting a statin (cholesterol medication) be advisable for my cardiovascular risk profile?",
      "Should I wear a continuous glucose monitor (CGM) for two weeks to see my glycemic variability?",
      "What is my target systolic and diastolic blood pressure goal?"
    ],
    actionableFollowUps: [
      "Book an in-person review with Dr. Arvind Kapoor (Cardiologist) or your Diabetologist within 5 days.",
      "Cut down refined sugar, white bakery items, and deep-fried snacks.",
      "Commit to 30-40 minutes of moderate post-meal walking daily.",
      "Monitor fasting and post-prandial blood glucose at home 2-3 times weekly."
    ],
    medicalDisclaimer: "MedWise AI provides simplified educational health insights and is NOT a substitute for formal clinical diagnosis or physician prescription. Always consult your qualified healthcare practitioner before beginning or changing any medical treatment or supplement regimen."
  }
];
