export type UserRole = "doctor" | "staff" | "guest";
export type VisitType = "new" | "follow_up" | "report";
export type AppointmentStatus = "en_route" | "waiting" | "in_room" | "completed" | "cancelled";
export type PaymentMethod = "bKash" | "Nagad" | "Card" | "Cash";

export interface MedicineItem {
  name: string;
  dosage: string;
  instruction: string;
  duration: string;
}

export interface ClinicalProtocol {
  id: string;
  label: string;
  diagnosis: string;
  medicines: MedicineItem[];
  tests: string[];
  advice: string;
  followUpDays: number;
}

export interface ChamberConfig {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  staffEmails: string[];
  chamberName: string;
  doctorName: string;
  qualifications: string;
  specialty: string;
  bmdcRegNo: string;
  address: string;
  phone: string;
  visitingHours: string;
  activeDelayMinutes: number;
  isChamberOpen: boolean;
  fees: {
    new: number;
    follow_up: number;
    report: number;
  };
  favoriteMedicines: MedicineItem[];
}

export interface Appointment {
  id?: string;
  chamberId: string;
  date: string;
  serialNo: number;
  patientName: string;
  patientPhone: string;
  accessPin: string;
  age: number;
  gender: "M" | "F";
  visitType: VisitType;
  status: AppointmentStatus;
  vitals: {
    bp: string;
    pulse: string;
    temp: string;
    weight: string;
    spo2: string;
    chiefComplaint: string;
  };
  feeAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: "paid" | "pending";
  paymentRef?: string;
  prescriptionId?: string;
  bookedBy: "patient_online" | "front_desk";
  createdAt: number;
}

export interface Prescription {
  id?: string;
  appointmentId: string;
  chamberId: string;
  date: string;
  serialNo: number;
  doctorName: string;
  doctorQualifications: string;
  bmdcRegNo: string;
  chamberName: string;
  chamberAddress: string;
  patientName: string;
  patientPhone: string;
  accessPin: string;
  age: number;
  gender: "M" | "F";
  vitalsSummary: string;
  diagnosis: string;
  clinicalNotes: string;
  medicines: MedicineItem[];
  testsRecommended: string[];
  advice: string;
  followUpDays: number;
  createdAt: number;
}

export function getTodayBD(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function normalizeBDPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("880") && digits.length === 13) return "0" + digits.slice(3);
  return digits;
}

export function toWhatsAppBD(phone: string): string {
  const clean = normalizeBDPhone(phone);
  return clean.startsWith("0") ? `88${clean}` : clean;
}

export const QUICK_COMPLAINTS = [
  "Hypertension Follow-Up",
  "Chest Tightness / Palpitations",
  "Fever & Cough",
  "Diabetes & Lipid Review",
  "Gastric / Abdominal Discomfort",
  "General Weakness & Dizziness",
];

export const QUICK_TESTS = [
  "CBC with ESR",
  "ECG (12 Lead)",
  "Fasting Lipid Profile",
  "HbA1c & FBS",
  "Serum Creatinine",
  "SGPT / LFT",
  "TSH",
  "Echocardiogram (2D/Doppler)",
  "Chest X-Ray P/A",
  "Urine R/M/E",
];

export const DOSAGE_CHIPS = ["1 + 0 + 1", "1 + 1 + 1", "0 + 0 + 1", "1 + 0 + 0", "0 + 1 + 0", "SOS"];
export const MEAL_CHIPS = ["After Meal", "30m Before Meal", "After Dinner", "After Breakfast", "With Water (SOS)"];
export const DURATION_CHIPS = ["5 Days", "7 Days", "14 Days", "1 Month", "2 Months", "Continue"];

export const INITIAL_FAVORITE_MEDICINES: MedicineItem[] = [
  { name: "Tab. Bizoran 5/20", dosage: "0 + 0 + 1", instruction: "After Dinner", duration: "1 Month" },
  { name: "Tab. Rosuva 10mg", dosage: "0 + 0 + 1", instruction: "After Dinner", duration: "1 Month" },
  { name: "Cap. Sergel 20mg", dosage: "1 + 0 + 1", instruction: "30m Before Meal", duration: "14 Days" },
  { name: "Tab. Napa Extend 665mg", dosage: "1 + 0 + 1", instruction: "After Meal", duration: "5 Days" },
  { name: "Tab. Concor 2.5mg", dosage: "1 + 0 + 0", instruction: "After Breakfast", duration: "1 Month" },
  { name: "Tab. Ecosprin 75mg", dosage: "0 + 1 + 0", instruction: "After Lunch", duration: "Continue" },
];

// 6-Second US EHR-Style 1-Click Clinical Protocol Bundles
export const CLINICAL_PROTOCOLS: ClinicalProtocol[] = [
  {
    id: "htn-lipid",
    label: "HTN + Dyslipidemia",
    diagnosis: "Essential Hypertension with Dyslipidemia",
    medicines: [
      { name: "Tab. Bizoran 5/20", dosage: "0 + 0 + 1", instruction: "After Dinner", duration: "1 Month" },
      { name: "Tab. Rosuva 10mg", dosage: "0 + 0 + 1", instruction: "After Dinner", duration: "1 Month" },
      { name: "Cap. Sergel 20mg", dosage: "1 + 0 + 0", instruction: "30m Before Meal", duration: "14 Days" },
    ],
    tests: ["ECG (12 Lead)", "Fasting Lipid Profile", "Serum Creatinine"],
    advice: "Restrict dietary salt (<5g/day) and saturated fats. Brisk walk 30 mins daily. Monitor home BP twice weekly.",
    followUpDays: 30,
  },
  {
    id: "cad-angina",
    label: "Stable CAD / Chest Tightness",
    diagnosis: "Stable Ischemic Heart Disease — Evaluation & Optimization",
    medicines: [
      { name: "Tab. Ecosprin 75mg", dosage: "0 + 1 + 0", instruction: "After Meal", duration: "Continue" },
      { name: "Tab. Concor 2.5mg", dosage: "1 + 0 + 0", instruction: "After Breakfast", duration: "1 Month" },
      { name: "Tab. Rosuva 10mg", dosage: "0 + 0 + 1", instruction: "After Dinner", duration: "1 Month" },
      { name: "Cap. Sergel 20mg", dosage: "1 + 0 + 1", instruction: "30m Before Meal", duration: "1 Month" },
    ],
    tests: ["ECG (12 Lead)", "Echocardiogram (2D/Doppler)", "HbA1c & FBS", "Fasting Lipid Profile"],
    advice: "Avoid strenuous exertion and heavy meals. Report immediately if chest pain persists >10 minutes at rest.",
    followUpDays: 14,
  },
  {
    id: "viral-fever",
    label: "Acute Viral Fever & Cough",
    diagnosis: "Acute Viral Febrile Illness with Upper Respiratory Tract Symptoms",
    medicines: [
      { name: "Tab. Napa Extend 665mg", dosage: "1 + 1 + 1", instruction: "After Meal", duration: "5 Days" },
      { name: "Tab. Fexo 120mg", dosage: "0 + 0 + 1", instruction: "After Dinner", duration: "7 Days" },
      { name: "Cap. Sergel 20mg", dosage: "1 + 0 + 1", instruction: "30m Before Meal", duration: "7 Days" },
    ],
    tests: ["CBC with ESR", "Urine R/M/E"],
    advice: "Drink plenty of oral fluids, lukewarm water, and rest adequately. Tepid sponging if fever exceeds 101°F.",
    followUpDays: 7,
  },
  {
    id: "apd-gastritis",
    label: "APD / Acute Gastritis",
    diagnosis: "Acid Peptic Disease / Acute Gastroesophageal Reflux",
    medicines: [
      { name: "Cap. Sergel 20mg", dosage: "1 + 0 + 1", instruction: "30m Before Meal", duration: "1 Month" },
      { name: "Susp. Gaviscon Liquid", dosage: "1 + 1 + 1", instruction: "After Meal", duration: "14 Days" },
    ],
    tests: ["SGPT / LFT", "CBC with ESR"],
    advice: "Avoid spicy/oily food, late-night meals, tea/coffee on empty stomach, and NSAID painkillers. Elevate head end 2 hours post-dinner.",
    followUpDays: 14,
  },
];