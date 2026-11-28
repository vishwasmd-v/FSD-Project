import { FamilyMember, Appointment, Prescription } from "@/types";

export const initialFamilyMembers: FamilyMember[] = [
  {
    id: "fam-1",
    name: "Ramesh Sharma",
    relationship: "Father",
    age: 71,
    gender: "Male",
    bloodGroup: "B+",
    allergies: ["Penicillin", "Sulfa Drugs"],
    chronicConditions: ["Hypertension", "Type 2 Diabetes", "Mild Osteoarthritis"],
    emergencyContact: "+91 98110 55443",
    isElderly: true,
    avatarColor: "bg-amber-100 text-amber-800 border-amber-300"
  },
  {
    id: "fam-2",
    name: "Kanta Sharma",
    relationship: "Mother",
    age: 68,
    gender: "Female",
    bloodGroup: "O+",
    allergies: ["Aspirin"],
    chronicConditions: ["Hypothyroidism", "Vitamin D Deficiency"],
    emergencyContact: "+91 98110 55443",
    isElderly: true,
    avatarColor: "bg-emerald-100 text-emerald-800 border-emerald-300"
  },
  {
    id: "fam-3",
    name: "Vishwas Sharma",
    relationship: "Self",
    age: 34,
    gender: "Male",
    bloodGroup: "B+",
    allergies: ["Pollen"],
    chronicConditions: ["Occasional Migraine"],
    emergencyContact: "+91 98110 99887",
    isElderly: false,
    avatarColor: "bg-blue-100 text-blue-800 border-blue-300"
  },
  {
    id: "fam-4",
    name: "Priya Sharma",
    relationship: "Spouse",
    age: 32,
    gender: "Female",
    bloodGroup: "A+",
    allergies: [],
    chronicConditions: ["Iron Deficiency Anemia (Mild)"],
    emergencyContact: "+91 98110 55443",
    isElderly: false,
    avatarColor: "bg-purple-100 text-purple-800 border-purple-300"
  },
  {
    id: "fam-5",
    name: "Aarav Sharma",
    relationship: "Child",
    age: 6,
    gender: "Male",
    bloodGroup: "B+",
    allergies: ["Peanuts (Mild)"],
    chronicConditions: ["Childhood Asthma (Controlled)"],
    emergencyContact: "+91 98110 55443",
    isElderly: false,
    avatarColor: "bg-rose-100 text-rose-800 border-rose-300"
  }
];

export const initialAppointments: Appointment[] = [
  {
    id: "apt-101",
    memberId: "fam-1",
    memberName: "Ramesh Sharma",
    relationship: "Father (Senior)",
    doctorName: "Dr. Arvind Kapoor (Cardiologist)",
    specialty: "Cardiology & Vascular Medicine",
    hospitalName: "Apex Heart & Multispeciality Institute",
    hospitalAddress: "Plot 104, Institutional Zone, Ring Road",
    appointmentDate: "2026-11-26",
    timeSlot: "10:30 AM",
    status: "Upcoming",
    reasonForVisit: "Quarterly blood pressure review and ECG checkup",
    notes: "Fasting lipid profile test already completed. Take previous prescriptions along.",
    reminderEnabled: true,
    reminderFrequency: "Both",
    caregiverAssisted: true
  },
  {
    id: "apt-102",
    memberId: "fam-2",
    memberName: "Kanta Sharma",
    relationship: "Mother (Senior)",
    doctorName: "Dr. Shalini Mehta (Endocrinologist)",
    specialty: "Endocrinology & Thyroid Care",
    hospitalName: "City Care Multi-Speciality Community Hospital",
    hospitalAddress: "42 Greenfield Avenue, South Extension",
    appointmentDate: "2026-11-28",
    timeSlot: "04:00 PM",
    status: "Upcoming",
    reasonForVisit: "Thyroid TSH level review and dosage calibration",
    notes: "Report pending from Thyrocare lab.",
    reminderEnabled: true,
    reminderFrequency: "24 Hours Before",
    caregiverAssisted: true
  },
  {
    id: "apt-103",
    memberId: "fam-5",
    memberName: "Aarav Sharma",
    relationship: "Child",
    doctorName: "Dr. Rohit Gupta (Pediatrician)",
    specialty: "Pediatrics & Child Wellness",
    hospitalName: "St. Jude Mother & Child Healthcare Center",
    hospitalAddress: "88 Orchid Garden Road, Block D",
    appointmentDate: "2026-12-02",
    timeSlot: "11:15 AM",
    status: "Upcoming",
    reasonForVisit: "Annual booster vaccination & growth check",
    notes: "Keep vaccination passport booklet ready.",
    reminderEnabled: true,
    reminderFrequency: "24 Hours Before",
    caregiverAssisted: true
  },
  {
    id: "apt-104",
    memberId: "fam-1",
    memberName: "Ramesh Sharma",
    relationship: "Father (Senior)",
    doctorName: "Dr. Vikrant Seth (Orthopedic Surgeon)",
    specialty: "Orthopedics & Joint Care",
    hospitalName: "Apex Heart & Multispeciality Institute",
    hospitalAddress: "Plot 104, Institutional Zone, Ring Road",
    appointmentDate: "2026-10-12",
    timeSlot: "03:00 PM",
    status: "Completed",
    reasonForVisit: "Right knee pain consultation & X-Ray inspection",
    notes: "Advised physiotherapy 3x weekly and Calcium supplements.",
    reminderEnabled: false,
    reminderFrequency: "24 Hours Before",
    caregiverAssisted: true
  }
];

export const initialPrescriptions: Prescription[] = [
  {
    id: "rx-201",
    memberId: "fam-1",
    memberName: "Ramesh Sharma",
    doctorName: "Dr. Arvind Kapoor",
    hospitalName: "Apex Heart & Multispeciality Institute",
    date: "2026-10-15",
    diagnosis: "Essential Hypertension & Pre-diabetes monitoring",
    medications: [
      {
        name: "Telmisartan 40mg",
        dosage: "1 tablet daily",
        frequency: "Once a day (Morning)",
        timing: "Before Meals",
        duration: "90 days"
      },
      {
        name: "Metformin 500mg SR",
        dosage: "1 tablet daily",
        frequency: "Once a day (Evening)",
        timing: "After Meals",
        duration: "90 days"
      },
      {
        name: "Rosuvastatin 10mg",
        dosage: "1 tablet daily",
        frequency: "Once a day (Night)",
        timing: "Bedtime",
        duration: "60 days"
      }
    ],
    followUpDate: "2026-11-26",
    notes: "Maintain low sodium diet (<2g/day). 30 minutes brisk walking daily."
  },
  {
    id: "rx-202",
    memberId: "fam-2",
    memberName: "Kanta Sharma",
    doctorName: "Dr. Shalini Mehta",
    hospitalName: "City Care Multi-Speciality Community Hospital",
    date: "2026-09-10",
    diagnosis: "Subclinical Hypothyroidism & Osteopenia",
    medications: [
      {
        name: "Thyroxine (Eltroxin) 50 mcg",
        dosage: "1 tablet daily",
        frequency: "Once daily empty stomach",
        timing: "Before Meals",
        duration: "90 days"
      },
      {
        name: "Cholecalciferol (Vitamin D3) 60,000 IU",
        dosage: "1 capsule weekly",
        frequency: "Once a week (Sundays)",
        timing: "After Meals",
        duration: "8 weeks"
      },
      {
        name: "Calcium Citrate Malate 500mg",
        dosage: "1 tablet daily",
        frequency: "Once a day (After lunch)",
        timing: "After Meals",
        duration: "60 days"
      }
    ],
    followUpDate: "2026-11-28",
    notes: "Do not take Calcium tablet within 4 hours of Thyroxine."
  }
];
