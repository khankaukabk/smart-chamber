"use client";

import { useEffect, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  updateDoc,
  where,
  setDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import {
  Appointment,
  AppointmentStatus,
  DEFAULT_CHAMBER,
  PaymentMethod,
  VisitType,
  getTodayBD,
} from "@/lib/types";
import { Clock, PlusCircle, Sparkles, Wallet } from "lucide-react";

export default function FrontDeskPage() {
  const [today, setToday] = useState("");
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [delayMinutes, setDelayMinutes] = useState(0);
  const [loading, setLoading] = useState(false);

  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("017");
  const [age, setAge] = useState(35);
  const [gender, setGender] = useState<"M" | "F">("M");
  const [visitType, setVisitType] = useState<VisitType>("new");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("bKash");
  const [bp, setBp] = useState("120/80");
  const [pulse, setPulse] = useState("76");
  const [chiefComplaint, setChiefComplaint] = useState("");

  useEffect(() => {
    const currentDay = getTodayBD();
    setToday(currentDay);

    const q = query(
      collection(db, "appointments"),
      where("chamberId", "==", DEFAULT_CHAMBER.id),
      where("date", "==", currentDay)
    );
    const unsub = onSnapshot(q, (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Appointment) }));
      rows.sort((a, b) => a.serialNo - b.serialNo);
      setAppointments(rows);
    });

    const unsubChamber = onSnapshot(doc(db, "chambers", DEFAULT_CHAMBER.id), (snap) => {
      if (snap.exists()) {
        setDelayMinutes(snap.data().activeDelayMinutes || 0);
      }
    });

    return () => {
      unsub();
      unsubChamber();
    };
  }, []);

  async function createSerial(data: Omit<Appointment, "serialNo" | "createdAt">) {
    const activeDay = today || getTodayBD();
    const counterRef = doc(db, "chambers", DEFAULT_CHAMBER.id, "dailyCounters", activeDay);
    const newApptRef = doc(collection(db, "appointments"));

    await runTransaction(db, async (tx) => {
      const counterSnap = await tx.get(counterRef);
      const nextSerial = counterSnap.exists() ? (counterSnap.data().lastSerial || 0) + 1 : 1;
      tx.set(counterRef, { lastSerial: nextSerial }, { merge: true });
      tx.set(newApptRef, {
        ...data,
        date: activeDay,
        serialNo: nextSerial,
        createdAt: Date.now(),
      });
    });
  }

  async function handleWalkIn(e: React.FormEvent) {
    e.preventDefault();
    if (!patientName.trim()) return;
    const activeDay = today || getTodayBD();
    setLoading(true);
    try {
      await createSerial({
        chamberId: DEFAULT_CHAMBER.id,
        date: activeDay,
        patientName,
        patientPhone,
        age: Number(age),
        gender,
        visitType,
        status: "waiting",
        vitals: { bp, pulse, weight: "68 kg", chiefComplaint: chiefComplaint || "General consultation" },
        pastVisitsCount: visitType === "follow_up" ? 2 : 0,
        feeAmount: DEFAULT_CHAMBER.fees[visitType],
        paymentMethod,
        paymentStatus: "paid",
      });
      setPatientName("");
      setChiefComplaint("");
    } finally {
      setLoading(false);
    }
  }

  async function seedProposalPatients() {
    const activeDay = today || getTodayBD();
    setLoading(true);
    try {
      await setDoc(doc(db, "chambers", DEFAULT_CHAMBER.id), DEFAULT_CHAMBER, { merge: true });
      const samples: Omit<Appointment, "serialNo" | "createdAt">[] = [
        {
          chamberId: DEFAULT_CHAMBER.id,
          date: activeDay,
          patientName: "Mahmudul Hasan",
          patientPhone: "01711223344",
          age: 52,
          gender: "M",
          visitType: "follow_up",
          status: "in_room",
          vitals: { bp: "135/85", pulse: "78", weight: "74 kg", chiefComplaint: "Hypertension & mild chest tightness review" },
          pastVisitsCount: 4,
          feeAmount: 600,
          paymentMethod: "bKash",
          paymentStatus: "paid",
        },
        {
          chamberId: DEFAULT_CHAMBER.id,
          date: activeDay,
          patientName: "Farzana Akter",
          patientPhone: "01819556677",
          age: 34,
          gender: "F",
          visitType: "new",
          status: "waiting",
          vitals: { bp: "118/76", pulse: "88", weight: "61 kg", chiefComplaint: "Palpitations & dizziness for 2 weeks" },
          pastVisitsCount: 0,
          feeAmount: 1000,
          paymentMethod: "Nagad",
          paymentStatus: "paid",
        },
        {
          chamberId: DEFAULT_CHAMBER.id,
          date: activeDay,
          patientName: "Abdul Karim",
          patientPhone: "01912889900",
          age: 61,
          gender: "M",
          visitType: "report",
          status: "en_route",
          vitals: { bp: "128/80", pulse: "72", weight: "69 kg", chiefComplaint: "Lipid profile & ECG report check" },
          pastVisitsCount: 1,
          feeAmount: 0,
          paymentMethod: "Cash",
          paymentStatus: "paid",
        },
      ];
      for (const s of samples) {
        await createSerial(s);
      }
    } finally {
      setLoading(false);
    }
  }

  async function broadcastDelay(mins: number) {
    await setDoc(
      doc(db, "chambers", DEFAULT_CHAMBER.id),
      { ...DEFAULT_CHAMBER, activeDelayMinutes: mins },
      { merge: true }
    );
  }

  async function updateStatus(id: string, status: AppointmentStatus) {
    await updateDoc(doc(db, "appointments", id), { status });
  }

  const totalRevenue = appointments.reduce((sum, a) => sum + (a.feeAmount || 0), 0);
  const byMethod = (m: PaymentMethod) =>
    appointments.filter((a) => a.paymentMethod === m).reduce((s, a) => s + a.feeAmount, 0);

  return (
    <main className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div>
          <span className="text-xs font-bold uppercase text-emerald-700">AI Paperless Front Desk (1-2 Staff)</span>
          <h1 className="text-2xl font-bold">Daily Serial & Vitals Desk {today ? `- ${today}` : ""}</h1>
          <p className="text-xs text-slate-500">
            Role Separation Active: Clinical notes & prescriptions are hidden from Front Desk staff.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {appointments.length === 0 && (
            <button
              onClick={seedProposalPatients}
              disabled={loading || !today}
              className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-3.5 py-2 rounded-lg"
            >
              <Sparkles className="w-4 h-4" /> Load 3 Demo Patients
            </button>
          )}
          <div className="flex items-center gap-1 bg-slate-100 p-1.5 rounded-lg text-xs">
            <Clock className="w-4 h-4 text-slate-600 ml-1" />
            <span className="font-medium mr-1">OT/Traffic Delay Alert:</span>
            {[0, 15, 30, 45].map((m) => (
              <button
                key={m}
                onClick={() => broadcastDelay(m)}
                className={`px-2 py-1 rounded font-semibold ${delayMinutes === m ? "bg-emerald-700 text-white" : "hover:bg-slate-200"
                  }`}
              >
                {m === 0 ? "On Time" : `+${m}m`}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-emerald-900 text-white p-4 rounded-xl">
          <div className="text-xs text-emerald-300 flex items-center gap-1">
            <Wallet className="w-3.5 h-3.5" /> Total Collection
          </div>
          <div className="text-2xl font-extrabold">BDT {totalRevenue.toLocaleString()}</div>
        </div>
        {(["bKash", "Nagad", "Card", "Cash"] as PaymentMethod[]).map((m) => (
          <div key={m} className="bg-white p-4 rounded-xl border border-slate-200">
            <div className="text-xs text-slate-500 font-semibold">{m} Audit</div>
            <div className="text-xl font-bold text-slate-900">BDT {byMethod(m).toLocaleString()}</div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <form onSubmit={handleWalkIn} className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
          <h2 className="font-bold text-base flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-emerald-600" /> Fast Walk-In & Vitals Entry
          </h2>
          <div>
            <label className="text-xs font-semibold text-slate-600">Patient Full Name</label>
            <input
              required
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="e.g. Nusrat Jahan"
              className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-xs font-semibold text-slate-600">Age</label>
              <input
                type="number"
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Sex</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as "M" | "F")}
                className="w-full mt-1 px-2 py-2 border rounded-lg text-sm bg-white"
              >
                <option value="M">Male</option>
                <option value="F">Female</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Mobile</label>
              <input
                value={patientPhone}
                onChange={(e) => setPatientPhone(e.target.value)}
                className="w-full mt-1 px-2 py-2 border rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-semibold text-slate-600">Visit Rule & Fee</label>
              <select
                value={visitType}
                onChange={(e) => setVisitType(e.target.value as VisitType)}
                className="w-full mt-1 px-2 py-2 border rounded-lg text-sm bg-white"
              >
                <option value="new">New (BDT 1,000)</option>
                <option value="follow_up">Follow-Up (BDT 600)</option>
                <option value="report">Report Check (BDT 0)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Payment Channel</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full mt-1 px-2 py-2 border rounded-lg text-sm bg-white"
              >
                <option value="bKash">bKash</option>
                <option value="Nagad">Nagad</option>
                <option value="Card">Card</option>
                <option value="Cash">Cash</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-semibold text-slate-600">BP (mmHg)</label>
              <input
                value={bp}
                onChange={(e) => setBp(e.target.value)}
                className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Pulse (bpm)</label>
              <input
                value={pulse}
                onChange={(e) => setPulse(e.target.value)}
                className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600">Chief Complaint (For Doctor Monitor)</label>
            <input
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="e.g. Fever & cough 4 days"
              className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !today}
            className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2.5 rounded-lg text-sm transition"
          >
            {loading ? "Assigning Atomic Serial..." : "Assign Serial & Check In"}
          </button>
        </form>

        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex justify-between items-center">
            <h2 className="font-bold">Today's Live Queue ({appointments.length} Serials)</h2>
            <span className="text-xs text-emerald-700 font-semibold">Live Real-Time Sync Active</span>
          </div>
          <div className="divide-y divide-slate-100">
            {appointments.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No patients checked in for today yet. Click <strong>Load 3 Demo Patients</strong> above or add a walk-in.
              </div>
            ) : (
              appointments.map((a) => (
                <div key={a.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="bg-slate-900 text-white font-extrabold text-sm px-3 py-2 rounded-lg">
                      #{String(a.serialNo).padStart(2, "0")}
                    </div>
                    <div>
                      <div className="font-bold text-slate-900">
                        {a.patientName}, {a.age}{a.gender}{" "}
                        <span className="text-xs font-medium text-slate-500 uppercase">({a.visitType.replace("_", "-")})</span>
                      </div>
                      <div className="text-xs text-slate-600">
                        BP: {a.vitals.bp} | Pulse: {a.vitals.pulse} | {a.vitals.chiefComplaint}
                      </div>
                      <div className="text-xs text-emerald-700 font-medium mt-0.5">
                        BDT {a.feeAmount} via {a.paymentMethod} | Phone: {a.patientPhone}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(["en_route", "waiting", "in_room", "completed"] as AppointmentStatus[]).map((st) => (
                      <button
                        key={st}
                        onClick={() => a.id && updateStatus(a.id, st)}
                        className={`px-2.5 py-1 rounded text-xs font-semibold capitalize ${a.status === st
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                      >
                        {st.replace("_", " ")}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </main>
  );
}