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
  accessPin: string; // 4-digit PIN for patient Rx privacy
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

// 1-Click Clinical Presets for Fast 60-Second Consultations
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