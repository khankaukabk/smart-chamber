// Firestore Collections inside database: "smart-chamber"
// 1. chambers/{chamberId}
// 2. chambers/{chamberId}/dailyCounters/{YYYY-MM-DD} -> { lastSerial: number }
// 3. appointments/{appointmentId}
// 4. prescriptions/{prescriptionId} (Private: Doctor & Patient only)

export type VisitType = "new" | "follow_up" | "report";
export type AppointmentStatus = "en_route" | "waiting" | "in_room" | "completed";
export type PaymentMethod = "bKash" | "Nagad" | "Card" | "Cash";

export interface Chamber {
    id: string;
    name: string;
    doctorName: string;
    qualifications: string;
    specialty: string;
    bmdcRegNo: string;
    address: string;
    activeDelayMinutes: number;
    fees: {
        new: number;
        follow_up: number;
        report: number;
    };
}

export interface Appointment {
    id?: string;
    chamberId: string;
    date: string; // "YYYY-MM-DD" (Asia/Dhaka) — keeps Doctor Monitor strictly Today-Only
    serialNo: number;
    patientName: string;
    patientPhone: string;
    age: number;
    gender: "M" | "F";
    visitType: VisitType;
    status: AppointmentStatus;
    vitals: {
        bp: string;
        pulse: string;
        weight: string;
        chiefComplaint: string;
    };
    pastVisitsCount: number;
    feeAmount: number;
    paymentMethod: PaymentMethod;
    paymentStatus: "paid" | "pending";
    prescriptionId?: string;
    createdAt: number;
}

export interface MedicineItem {
    name: string;
    dosage: string;        // e.g. "1 + 0 + 1"
    instructionBn: string; // e.g. "খাবার পরে (After Meal)"
    duration: string;      // e.g. "14 Days"
}

export interface Prescription {
    id?: string;
    appointmentId: string;
    chamberId: string;
    date: string;
    serialNo: number;
    patientName: string;
    patientPhone: string;
    age: number;
    gender: "M" | "F";
    diagnosis: string;
    vitalsSummary: string;
    medicines: MedicineItem[];
    testsRecommended: string;
    adviceBn: string;
    followUpDays: number;
    createdAt: number;
}

// Helper for Bangladesh Standard Time (UTC+6) YYYY-MM-DD
export function getTodayBD(): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Dhaka",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());
}

export const DEFAULT_CHAMBER: Chamber = {
    id: "ctg-cardio-01",
    name: "GrowShare Smart Cardiac & Medicine Chamber",
    doctorName: "Prof. Dr. Tareq Mahmud",
    qualifications: "MBBS, FCPS (Medicine), MD (Cardiology)",
    specialty: "Interventional Cardiology & Internal Medicine",
    bmdcRegNo: "A-38492",
    address: "GEC Circle, Nasirabad, Chattogram",
    activeDelayMinutes: 0,
    fees: { new: 1000, follow_up: 600, report: 0 },
};