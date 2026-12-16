"use client";

import { useEffect, useState } from "react";
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import {
  Appointment,
  DEFAULT_CHAMBER,
  PaymentMethod,
  Prescription,
  VisitType,
  getTodayBD,
} from "@/lib/types";
import { AlertTriangle, CheckCircle2, FileText, Search } from "lucide-react";

export default function PatientPortalPage() {
  const [today, setToday] = useState("");
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [delayMinutes, setDelayMinutes] = useState(0);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("01711223344");
  const [age, setAge] = useState(40);
  const [gender, setGender] = useState<"M" | "F">("M");
  const [visitType, setVisitType] = useState<VisitType>("new");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("bKash");
  const [bookedSerial, setBookedSerial] = useState<number | null>(null);

  const [lookupPhone, setLookupPhone] = useState("01711223344");
  const [myPrescriptions, setMyPrescriptions] = useState<Prescription[]>([]);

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
      if (snap.exists()) setDelayMinutes(snap.data().activeDelayMinutes || 0);
    });

    return () => {
      unsub();
      unsubChamber();
    };
  }, []);

  const nowServing = appointments.find((a) => a.status === "in_room");

  async function handleOnlineBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const activeDay = today || getTodayBD();
    const counterRef = doc(db, "chambers", DEFAULT_CHAMBER.id, "dailyCounters", activeDay);
    const newApptRef = doc(collection(db, "appointments"));
    let assigned = 1;

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(counterRef);
      assigned = snap.exists() ? (snap.data().lastSerial || 0) + 1 : 1;
      tx.set(counterRef, { lastSerial: assigned }, { merge: true });
      tx.set(newApptRef, {
        chamberId: DEFAULT_CHAMBER.id,
        date: activeDay,
        serialNo: assigned,
        patientName: name,
        patientPhone: phone,
        age: Number(age),
        gender,
        visitType,
        status: "en_route",
        vitals: { bp: "Pending Desk", pulse: "-", weight: "-", chiefComplaint: "Booked via 24/7 Patient Portal" },
        pastVisitsCount: 0,
        feeAmount: DEFAULT_CHAMBER.fees[visitType],
        paymentMethod,
        paymentStatus: "paid",
        createdAt: Date.now(),
      } satisfies Appointment);
    });
    setBookedSerial(assigned);
    setName("");
  }

  async function searchMyPrescriptions() {
    const q = query(
      collection(db, "prescriptions"),
      where("patientPhone", "==", lookupPhone.trim())
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Prescription) }));
    list.sort((a, b) => b.createdAt - a.createdAt);
    setMyPrescriptions(list);
  }

  return (
    <main className="max-w-5xl mx-auto px-4 py-8 space-y-8">
      <section className="bg-emerald-950 text-white rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <span className="text-emerald-400 text-xs font-bold uppercase">Live Queue & Doctor ETA Tracker</span>
          <h1 className="text-xl font-bold mt-0.5">{DEFAULT_CHAMBER.doctorName}</h1>
          <p className="text-xs text-slate-300">{DEFAULT_CHAMBER.address}</p>
          {delayMinutes > 0 && (
            <div className="mt-2 inline-flex items-center gap-1.5 bg-amber-500 text-slate-950 text-xs font-bold px-3 py-1 rounded-full">
              <AlertTriangle className="w-3.5 h-3.5" /> Live Alert: Doctor delayed by +{delayMinutes} mins in OT/Traffic
            </div>
          )}
        </div>
        <div className="bg-white/10 px-5 py-3 rounded-xl text-center shrink-0">
          <div className="text-xs uppercase text-emerald-300 font-semibold">Now In Chamber</div>
          <div className="text-3xl font-extrabold">
            {nowServing ? `#${String(nowServing.serialNo).padStart(2, "0")}` : "Waiting"}
          </div>
          <div className="text-[11px] text-slate-300">{appointments.length} Total Serials Today</div>
        </div>
      </section>

      <div className="grid md:grid-cols-2 gap-6">
        <form onSubmit={handleOnlineBooking} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
          <h2 className="font-bold text-lg">24/7 Online Serial Booking</h2>
          {bookedSerial && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              Confirmed! Your today's Serial is #{String(bookedSerial).padStart(2, "0")}. Synced to Front Desk & Doctor Monitor.
            </div>
          )}
          <div>
            <label className="text-xs font-semibold text-slate-600">Patient Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter patient name"
              className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="text-xs font-semibold text-slate-600">Mobile Number (OTP ID)</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Age</label>
              <input
                type="number"
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-semibold text-slate-600">Visit Type</label>
              <select
                value={visitType}
                onChange={(e) => setVisitType(e.target.value as VisitType)}
                className="w-full mt-1 px-2 py-2 border rounded-lg text-sm bg-white"
              >
                <option value="new">New Visit (BDT 1,000)</option>
                <option value="follow_up">Follow-Up (BDT 600)</option>
                <option value="report">Report Showing (BDT 0)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Pay Fee Via</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full mt-1 px-2 py-2 border rounded-lg text-sm bg-white"
              >
                <option value="bKash">bKash</option>
                <option value="Nagad">Nagad</option>
                <option value="Card">Visa / Mastercard</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={!today}
            className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2.5 rounded-xl text-sm transition"
          >
            Pay & Get Instant Serial Number
          </button>
        </form>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
          <h2 className="font-bold text-lg">My Digital Prescriptions & Records</h2>
          <div className="flex gap-2">
            <input
              value={lookupPhone}
              onChange={(e) => setLookupPhone(e.target.value)}
              placeholder="Enter mobile e.g. 01711223344"
              className="flex-1 px-3 py-2 border rounded-lg text-sm"
            />
            <button
              type="button"
              onClick={searchMyPrescriptions}
              className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 rounded-lg"
            >
              <Search className="w-4 h-4" /> View Rx
            </button>
          </div>

          <div className="space-y-3">
            {myPrescriptions.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                Enter your mobile number (e.g., <code>01711223344</code> after completing Mahmudul Hasan's Rx on the Doctor Monitor) to view clear typed digital prescriptions.
              </p>
            ) : (
              myPrescriptions.map((rx) => (
                <div key={rx.id} className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-2">
                  <div className="flex justify-between items-center border-b border-emerald-100 pb-2">
                    <span className="font-bold text-sm text-emerald-950 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-emerald-700" /> {rx.date} - Serial #{String(rx.serialNo).padStart(2, "0")}
                    </span>
                    <span className="text-[11px] bg-emerald-700 text-white px-2 py-0.5 rounded font-semibold">
                      QR Verified
                    </span>
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>Diagnosis:</strong> {rx.diagnosis} ({rx.vitalsSummary})
                  </div>
                  <ul className="space-y-1 text-xs">
                    {rx.medicines.map((m, i) => (
                      <li key={i} className="bg-white p-2 rounded border border-slate-200">
                        <div className="font-bold text-slate-900">
                          {m.name} - <span className="text-emerald-700">{m.dosage}</span> ({m.duration})
                        </div>
                        <div className="text-slate-600">{m.instructionBn}</div>
                      </li>
                    ))}
                  </ul>
                  <div className="text-xs text-slate-700 pt-1">
                    <strong>Advice:</strong> {rx.adviceBn}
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