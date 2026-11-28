import { Hospital } from "@/types";

export const initialHospitals: Hospital[] = [
  {
    id: "hosp-1",
    name: "City Care Multi-Speciality Community Hospital",
    tagline: "Affordable, compassionate healthcare for all families",
    city: "Metro City",
    locality: "South Extension",
    address: "42 Greenfield Avenue, Near Central Bus Terminal",
    distanceKm: 3.4,
    rating: 4.4,
    reviewCount: 1420,
    budgetTier: "Budget-Friendly",
    specialties: ["General Medicine", "Pediatrics", "Orthopedics", "Obstetrics & Gynecology", "General Surgery"],
    facilities: ["24/7 Emergency", "Pharmacy", "Pathology Lab", "Ultrasound", "Cashless Insurance"],
    cashlessInsurance: true,
    emergency24x7: true,
    icuBedsAvailable: 6,
    generalBedsAvailable: 28,
    consultationFee: 400,
    treatmentCosts: {
      "General Consultation": {
        procedureName: "General Consultation & Basic Checkup",
        minCost: 350,
        maxCost: 500,
        averageCost: 400,
        consultationFee: 400,
        diagnosticCostEst: 800,
        roomRentPerDay: 1200
      },
      "Normal Delivery (Maternity)": {
        procedureName: "Normal Delivery (Maternity)",
        minCost: 22000,
        maxCost: 35000,
        averageCost: 28000,
        consultationFee: 400,
        diagnosticCostEst: 4500,
        roomRentPerDay: 1500
      },
      "C-Section Delivery": {
        procedureName: "C-Section Delivery",
        minCost: 38000,
        maxCost: 52000,
        averageCost: 45000,
        consultationFee: 500,
        diagnosticCostEst: 6500,
        roomRentPerDay: 1800
      },
      "Appendectomy (Laparoscopic)": {
        procedureName: "Appendectomy (Laparoscopic)",
        minCost: 35000,
        maxCost: 50000,
        averageCost: 42000,
        consultationFee: 500,
        diagnosticCostEst: 5000,
        roomRentPerDay: 1500
      },
      "Knee Arthroscopy": {
        procedureName: "Knee Arthroscopy",
        minCost: 40000,
        maxCost: 65000,
        averageCost: 52000,
        consultationFee: 500,
        diagnosticCostEst: 7000,
        roomRentPerDay: 1800
      },
      "Cataract Surgery (Per Eye)": {
        procedureName: "Cataract Surgery (Phacoemulsification)",
        minCost: 15000,
        maxCost: 28000,
        averageCost: 20000,
        consultationFee: 400,
        diagnosticCostEst: 2500,
        roomRentPerDay: 1200
      }
    },
    reviews: [
      {
        id: "r1",
        author: "Ramesh Sharma",
        rating: 5,
        comment: "Very reasonable pricing for surgery. Doctors are humble and transparent about costs. Highly recommended for middle-class families.",
        date: "2026-10-14",
        verifiedPatient: true
      },
      {
        id: "r2",
        author: "Sunita Verma",
        rating: 4,
        comment: "Clean general wards and quick admission. Waiting times can be 30-40 minutes during morning OPD.",
        date: "2026-09-28",
        verifiedPatient: true
      }
    ],
    phone: "+91 98110 23456",
    emergencyPhone: "+91 98110 23499",
    image: "https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=800&q=80",
    accreditations: ["NABH Accredited", "Ayushman Bharat Empanelled"]
  },
  {
    id: "hosp-2",
    name: "Apex Heart & Multispeciality Institute",
    tagline: "Leading cardiac, neurology & minimally invasive surgical excellence",
    city: "Metro City",
    locality: "Sector 18 Cyber District",
    address: "Plot 104, Institutional Zone, Ring Road",
    distanceKm: 6.8,
    rating: 4.8,
    reviewCount: 3890,
    budgetTier: "Moderate",
    specialties: ["Cardiology", "Neurology", "Orthopedics", "Gastroenterology", "Pulmonology", "Critical Care"],
    facilities: ["24/7 Advanced Cardiac ER", "Cath Lab", "Advanced MRI/CT", "Surgical ICU", "Robotic OT", "Ambulance with Ventilator"],
    cashlessInsurance: true,
    emergency24x7: true,
    icuBedsAvailable: 14,
    generalBedsAvailable: 52,
    consultationFee: 850,
    treatmentCosts: {
      "General Consultation": {
        procedureName: "Specialist Consultation",
        minCost: 800,
        maxCost: 1100,
        averageCost: 850,
        consultationFee: 850,
        diagnosticCostEst: 2500,
        roomRentPerDay: 3500
      },
      "Coronary Angiography": {
        procedureName: "Coronary Angiography",
        minCost: 18000,
        maxCost: 26000,
        averageCost: 22000,
        consultationFee: 850,
        diagnosticCostEst: 4000,
        roomRentPerDay: 4000
      },
      "Angioplasty (Single Stent)": {
        procedureName: "Coronary Angioplasty with Drug-Eluting Stent",
        minCost: 120000,
        maxCost: 185000,
        averageCost: 145000,
        consultationFee: 1000,
        diagnosticCostEst: 15000,
        roomRentPerDay: 4500
      },
      "Total Knee Replacement (Single)": {
        procedureName: "Total Knee Replacement (Robotic-Assisted)",
        minCost: 140000,
        maxCost: 210000,
        averageCost: 175000,
        consultationFee: 900,
        diagnosticCostEst: 18000,
        roomRentPerDay: 4000
      },
      "Laparoscopic Gallbladder Surgery": {
        procedureName: "Laparoscopic Cholecystectomy",
        minCost: 65000,
        maxCost: 95000,
        averageCost: 78000,
        consultationFee: 850,
        diagnosticCostEst: 8500,
        roomRentPerDay: 3500
      }
    },
    reviews: [
      {
        id: "r3",
        author: "Col. Sanjeev Nair",
        rating: 5,
        comment: "My father underwent angioplasty here. Dr. Kapoor explained everything clearly. Cashless insurance approval took less than 45 minutes.",
        date: "2026-11-02",
        verifiedPatient: true
      },
      {
        id: "r4",
        author: "Meera Krishnan",
        rating: 4.5,
        comment: "Excellent nursing staff and modern equipment. Valet parking and smooth discharge process.",
        date: "2026-10-18",
        verifiedPatient: true
      }
    ],
    phone: "+91 98220 88990",
    emergencyPhone: "+91 98220 88999",
    image: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=800&q=80",
    accreditations: ["JCI International", "NABH Tertiary", "NABL Diagnostics"]
  },
  {
    id: "hosp-3",
    name: "SilverOak Medilife Super Specialty Hospital",
    tagline: "World-class tertiary care, oncology, organ transplant & robotic surgery",
    city: "Metro City",
    locality: "Airport Expressway",
    address: "Block B, Health City Enclave, Tech Corridor",
    distanceKm: 11.2,
    rating: 4.9,
    reviewCount: 5210,
    budgetTier: "Premium",
    specialties: ["Oncology", "Cardiology", "Organ Transplant", "Spine Surgery", "Neurosurgery", "Pediatric Intensive Care"],
    facilities: ["24/7 Trauma Level 1", "CyberKnife Radiotherapy", "Robotic DaVinci Xi", "Luxury Suites", "Helipad", "International Patient Desk"],
    cashlessInsurance: true,
    emergency24x7: true,
    icuBedsAvailable: 22,
    generalBedsAvailable: 80,
    consultationFee: 1500,
    treatmentCosts: {
      "General Consultation": {
        procedureName: "Senior Consultant / Department Head",
        minCost: 1500,
        maxCost: 2200,
        averageCost: 1700,
        consultationFee: 1500,
        diagnosticCostEst: 6000,
        roomRentPerDay: 8500
      },
      "Angioplasty (Single Stent)": {
        procedureName: "Advanced Angioplasty (IVUS / OCT Guided)",
        minCost: 190000,
        maxCost: 290000,
        averageCost: 235000,
        consultationFee: 1800,
        diagnosticCostEst: 25000,
        roomRentPerDay: 9500
      },
      "Total Knee Replacement (Single)": {
        procedureName: "High-Flex Knee Replacement (Mako Robotic)",
        minCost: 240000,
        maxCost: 340000,
        averageCost: 280000,
        consultationFee: 1600,
        diagnosticCostEst: 28000,
        roomRentPerDay: 9000
      },
      "Chemotherapy Session": {
        procedureName: "Targeted Chemotherapy Session (Daycare)",
        minCost: 45000,
        maxCost: 85000,
        averageCost: 62000,
        consultationFee: 1500,
        diagnosticCostEst: 14000,
        roomRentPerDay: 6000
      },
      "Spine Decompression (Microscopic)": {
        procedureName: "Minimally Invasive Spine Surgery",
        minCost: 180000,
        maxCost: 290000,
        averageCost: 230000,
        consultationFee: 1800,
        diagnosticCostEst: 22000,
        roomRentPerDay: 9000
      }
    },
    reviews: [
      {
        id: "r5",
        author: "Pooja Singhania",
        rating: 5,
        comment: "State-of-the-art facilities. Felt like a luxury hotel with five-star medical care. Premium pricing but worth every rupee for complex surgeries.",
        date: "2026-11-10",
        verifiedPatient: true
      },
      {
        id: "r6",
        author: "Dr. Arvind Patel",
        rating: 4.8,
        comment: "Immaculate sterile protocols, top notch ICUs, and eminent doctors. Billing is transparent with itemized digital receipts.",
        date: "2026-10-30",
        verifiedPatient: true
      }
    ],
    phone: "+91 98330 11223",
    emergencyPhone: "+91 98330 11911",
    image: "https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=800&q=80",
    accreditations: ["JCI USA Gold Seal", "NABH Digital Hospital", "Green OT Certified"]
  },
  {
    id: "hosp-4",
    name: "Janata Seva Charitable Trust Hospital",
    tagline: "Subsidized and low-cost quality healthcare for common citizens",
    city: "Metro City",
    locality: "Old Town Market",
    address: "15 Railway Colony Road, Near Gandhi Memorial",
    distanceKm: 2.1,
    rating: 4.2,
    reviewCount: 940,
    budgetTier: "Budget-Friendly",
    specialties: ["General Medicine", "Pediatrics", "Ophthalmology", "Dermatology", "Dentistry", "Ayurveda & Homeopathy"],
    facilities: ["24/7 Emergency", "Jan Aushadhi Subsidized Pharmacy", "X-Ray", "Dialysis Unit"],
    cashlessInsurance: true,
    emergency24x7: true,
    icuBedsAvailable: 4,
    generalBedsAvailable: 40,
    consultationFee: 150,
    treatmentCosts: {
      "General Consultation": {
        procedureName: "OPD Medical Examination",
        minCost: 100,
        maxCost: 200,
        averageCost: 150,
        consultationFee: 150,
        diagnosticCostEst: 400,
        roomRentPerDay: 500
      },
      "Cataract Surgery (Per Eye)": {
        procedureName: "Subsidized IOL Cataract Surgery",
        minCost: 6000,
        maxCost: 12000,
        averageCost: 8500,
        consultationFee: 150,
        diagnosticCostEst: 1200,
        roomRentPerDay: 500
      },
      "Hemodialysis (Per Session)": {
        procedureName: "Kidney Dialysis (Subsidized)",
        minCost: 900,
        maxCost: 1400,
        averageCost: 1100,
        consultationFee: 150,
        diagnosticCostEst: 800,
        roomRentPerDay: 600
      },
      "Normal Delivery (Maternity)": {
        procedureName: "Maternity Care & Delivery",
        minCost: 12000,
        maxCost: 20000,
        averageCost: 15000,
        consultationFee: 150,
        diagnosticCostEst: 2000,
        roomRentPerDay: 700
      }
    },
    reviews: [
      {
        id: "r7",
        author: "Babulal Yadav",
        rating: 4.5,
        comment: "Medicines are available at 70% discount from generic store. Very helpful for pensioners and daily wage workers.",
        date: "2026-10-05",
        verifiedPatient: true
      }
    ],
    phone: "+91 98100 44556",
    emergencyPhone: "+91 98100 44500",
    image: "https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=800&q=80",
    accreditations: ["Govt Trust Regd", "Ayushman Bharat Certified"]
  },
  {
    id: "hosp-5",
    name: "St. Jude Mother & Child Healthcare Center",
    tagline: "Dedicated pediatric, neonatal and maternal wellness hospital",
    city: "Metro City",
    locality: "Vasant Garden",
    address: "88 Orchid Garden Road, Block D",
    distanceKm: 4.9,
    rating: 4.7,
    reviewCount: 2150,
    budgetTier: "Moderate",
    specialties: ["Pediatrics", "Neonatology (NICU)", "Obstetrics & Gynecology", "Fertility & IVF", "Pediatric Surgery"],
    facilities: ["Level 3 NICU", "Lactation Clinic", "Pediatric ER 24/7", "Water Birth Suites", "Child Play Zone"],
    cashlessInsurance: true,
    emergency24x7: true,
    icuBedsAvailable: 10,
    generalBedsAvailable: 35,
    consultationFee: 700,
    treatmentCosts: {
      "General Consultation": {
        procedureName: "Pediatric / Gynec Consultation",
        minCost: 650,
        maxCost: 850,
        averageCost: 700,
        consultationFee: 700,
        diagnosticCostEst: 1800,
        roomRentPerDay: 3000
      },
      "Normal Delivery (Maternity)": {
        procedureName: "Comfort Maternity Delivery Package",
        minCost: 45000,
        maxCost: 68000,
        averageCost: 55000,
        consultationFee: 700,
        diagnosticCostEst: 6000,
        roomRentPerDay: 3500
      },
      "C-Section Delivery": {
        procedureName: "Cesarean Delivery Package with Neonatal Care",
        minCost: 70000,
        maxCost: 98000,
        averageCost: 82000,
        consultationFee: 800,
        diagnosticCostEst: 8500,
        roomRentPerDay: 4000
      },
      "Pediatric Hernia Surgery": {
        procedureName: "Pediatric Laparoscopic Herniotomy",
        minCost: 38000,
        maxCost: 55000,
        averageCost: 46000,
        consultationFee: 750,
        diagnosticCostEst: 5000,
        roomRentPerDay: 3000
      }
    },
    reviews: [
      {
        id: "r8",
        author: "Ananya Saxena",
        rating: 5,
        comment: "Warm and caring staff for new mothers. The NICU team saved our premature twins. We are eternally grateful.",
        date: "2026-11-12",
        verifiedPatient: true
      }
    ],
    phone: "+91 98770 99881",
    emergencyPhone: "+91 98770 99800",
    image: "https://images.unsplash.com/photo-1538108149393-fbbd81895907?auto=format&fit=crop&w=800&q=80",
    accreditations: ["NABH Accredited", "WHO Baby-Friendly Hospital"]
  }
];
