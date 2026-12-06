export type BudgetTier = 'Budget-Friendly' | 'Moderate' | 'Premium';

export interface TreatmentCost {
  procedureName: string;
  minCost: number;
  maxCost: number;
  averageCost: number;
  consultationFee: number;
  diagnosticCostEst: number;
  roomRentPerDay: number;
}

export interface ConsultationFeeOption {
  treatmentName: string;
  department: string;
  doctorName?: string | null;
  minCost: number | null;
  maxCost: number | null;
  displayFee: string;
  withinBudget?: boolean;
  matchesSearch?: boolean;
  priceSource?: string;
  notes?: string;
}

export interface HospitalReview {
  id: string;
  author: string;
  rating: number;
  comment: string;
  date: string;
  verifiedPatient: boolean;
}

export interface Hospital {
  id: string;
  name: string;
  tagline: string | null;
  city: string;
  locality: string;
  address: string | null;
  distanceKm: number | null;
  rating: number | null;
  reviewCount: number | null;
  budgetTier: BudgetTier | 'Unverified';
  specialties: string[];
  relevantSpecialties?: string[];
  facilities: string[];
  consultationOptions?: ConsultationFeeOption[];
  cashlessInsurance: boolean;
  emergency24x7: boolean;
  icuBedsAvailable: number | null;
  generalBedsAvailable: number | null;
  consultationFee: number | null;
  treatmentCosts: Record<string, TreatmentCost>;
  reviews: HospitalReview[];
  phone: string | null;
  emergencyPhone: string | null;
  website?: string | null;
  googlePlaceId?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  directionsUrl?: string | null;
  ratingSource?: string | null;
  priceCategory?: 'within_budget' | 'slightly_above_budget' | 'above_budget' | 'price_unavailable';
  matchedTreatment?: string | null;
  displayPrice?: string | null;
  recommendationRationale?: string | null;
  image: string;
  accreditations: string[]; // e.g. NABH, JCI, NABL
  verificationStatus?: string;
  dataSource?: string;
}

export interface FamilyMember {
  id: string;
  name: string;
  relationship: 'Self' | 'Father' | 'Mother' | 'Spouse' | 'Child' | 'Grandfather' | 'Grandmother';
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  bloodGroup: string;
  allergies: string[];
  chronicConditions: string[];
  emergencyContact: string;
  isElderly: boolean;
  avatarColor: string;
}

export interface Appointment {
  id: string;
  memberId: string;
  memberName: string;
  relationship: string;
  doctorName: string;
  specialty: string;
  hospitalName: string;
  hospitalAddress: string;
  appointmentDate: string; // YYYY-MM-DD
  timeSlot: string;
  status: 'Upcoming' | 'Completed' | 'Cancelled' | 'Rescheduled';
  reasonForVisit: string;
  notes?: string;
  reminderEnabled: boolean;
  reminderFrequency: '24 Hours Before' | '2 Hours Before' | 'Both';
  caregiverAssisted: boolean;
  smsConsent?: boolean;
  patientMobile?: string | null;
  reminderStatus?: 'pending' | 'processing' | 'sent' | 'failed' | 'cancelled' | null;
  reminderScheduledTime?: string | null;
  reminderSentAt?: string | null;
}

export interface Medication {
  name: string;
  dosage: string;
  frequency: string;
  timing: 'Before Meals' | 'After Meals' | 'With Food' | 'Bedtime';
  duration: string;
}

export interface Prescription {
  id: string;
  memberId: string;
  memberName: string;
  doctorName: string;
  hospitalName: string;
  date: string;
  diagnosis: string;
  medications: Medication[];
  followUpDate: string;
  notes: string;
}

export type BiomarkerStatus = 'Normal' | 'Low' | 'High' | 'Critical' | 'Not Determined';

export interface Biomarker {
  name: string;
  category: string;
  value: number | string;
  unit: string;
  normalRange: string;
  status: BiomarkerStatus;
  explanation: string;
  clinicalSignificance: string;
}

export interface NutritionalInsight {
  nutrient: string;
  status: 'Optimal' | 'Borderline' | 'Deficient';
  deficiencyName: string;
  possibleCauses: string[];
  commonSymptoms: string[];
  recommendedFoods: string[];
  dietaryTips: string;
}

export interface ReportAnalysisResult {
  id: string;
  fileName: string;
  fileSize: string;
  uploadDate: string;
  patientName: string;
  patientAge?: number;
  reportType: string;
  overallHealthSummary: string;
  riskAssessment: 'Low Risk' | 'Moderate Risk' | 'High Risk Attention Needed';
  biomarkers: Biomarker[];
  abnormalCount: number;
  normalCount: number;
  nutritionalInsights: NutritionalInsight[];
  recommendedSpecialist: string;
  suggestedQuestionsForDoctor: string[];
  actionableFollowUps: string[];
  medicalDisclaimer: string;
  aiAvailable?: boolean;
  aiStatusMessage?: string;
  extractedText?: string;
  extracted_text_preview?: string;
}
