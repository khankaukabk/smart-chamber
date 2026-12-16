"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { useChamberAuth } from "@/context/AuthContext";
import {
  Appointment,
  PaymentMethod,
  VisitType,
  getTodayBD,
  normalizeBDPhone,
} from "@/lib/types";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileCheck2,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export default function CommercialHomePage() {
  const { chamber, loading } = useChamberAuth();
  const [today, setToday] = useState("");
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  // 1-Click Patient Booking State
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState<"M" | "F">("M");
  const [visitType, setVisitType] = useState<VisitType>("new");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("bKash");
  const [paymentRef, setPaymentRef] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<{ serial: number; pin: string } | null>(null);

  useEffect(() => {
    const currentDay = getTodayBD();
    setToday(currentDay);

    const q = query(
      collection(db, "appointments"),
      where("chamberId", "==", "primary"),
      where("date", "==", currentDay)
    );
    return onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Appointment) }));
      list.sort((a, b) => a.serialNo - b.serialNo);
      setAppointments(list);
    });
  }, []);

  const inRoom = appointments.find((a) => a.status === "in_room");
  const waitingCount = appointments.filter((a) => a.status === "waiting" || a.status === "en_route").length;

  async function handleQuickBook(e: React.FormEvent) {
    e.preventDefault();
    if (!chamber || !name.trim() || !phone.trim()) return;
    setSubmitting(true);
    try {
      const activeDay = today || getTodayBD();
      const cleanPhone = normalizeBDPhone(phone);
      const pin = cleanPhone.slice(-4) || "1234";
      const counterRef = doc(db, "chambers", "primary", "dailyCounters", activeDay);
      const apptRef = doc(collection(db, "appointments"));
      let assigned = 1;

      await runTransaction(db, async (tx) => {
        const snap = await tx.get(counterRef);
        assigned = snap.exists() ? (snap.data().lastSerial || 0) + 1 : 1;
        tx.set(counterRef, { lastSerial: assigned }, { merge: true });
        tx.set(apptRef, {
          chamberId: "primary",
          date: activeDay,
          serialNo: assigned,
          patientName: name.trim(),
          patientPhone: cleanPhone,
          accessPin: pin,
          age: Number(age) || 30,
          gender,
          visitType,
          status: "en_route",
          vitals: {
            bp: "-",
            pulse: "-",
            temp: "-",
            weight: "-",
            spo2: "-",
            chiefComplaint: "Online Serial Booking",
          },
          feeAmount: chamber.fees[visitType],
          paymentMethod,
          paymentStatus: paymentMethod === "Cash" ? "pending" : "paid",
          paymentRef: paymentRef.trim(),
          bookedBy: "patient_online",
          createdAt: Date.now(),
        } satisfies Appointment);
      });

      setConfirmed({ serial: assigned, pin });
      setName("");
      setPaymentRef("");
    } finally {
      setSubmitting(false);
    }
  }

  if (!loading && !chamber) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-16">
        <div className="bg-gradient-to-br from-emerald-950 to-slate-900 text-white rounded-3xl p-8 md:p-12 shadow-xl space-y-6">
          <span className="inline-flex items-center gap-1.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" /> First-Time Commercial Activation
          </span>
          <h1 className="text-3xl md:text-5xl font-extrabold leading-tight">
            Activate Your Paperless Medical Chamber
          </h1>
          <p className="text-slate-300 text-base md:text-lg max-w-2xl">
            Welcome to your live GrowShare Smart Medical Chamber server. Sign in as the Physician / Clinic Owner to configure your letterhead, BMDC registration, consultation fees, and staff desk accounts in one click.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-extrabold px-6 py-3.5 rounded-xl transition"
          >
            Claim Doctor Account & Activate Clinic <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 py-8 md:py-12 space-y-10">
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Doctor Profile & Live Queue Status */}
        <section className="lg:col-span-7 space-y-6">
          <div className="bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 text-white rounded-3xl p-7 md:p-10 shadow-xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="bg-emerald-400/15 text-emerald-300 border border-emerald-400/30 px-3 py-1 rounded-full text-xs font-bold">
                BMDC Verified Specialist Chamber
              </span>
              <span
                className={`text-xs font-bold px-3 py-1 rounded-full ${chamber?.isChamberOpen !== false
                    ? "bg-emerald-500 text-emerald-950"
                    : "bg-rose-500 text-white"
                  }`}
              >
                {chamber?.isChamberOpen !== false ? "Booking Open 24/7" : "Chamber Closed Today"}
              </span>
            </div>

            <div className="space-y-2">
              <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">
                {chamber?.doctorName}
              </h1>
              <p className="text-emerald-300 font-semibold text-sm md:text-base">
                {chamber?.qualifications}
              </p>
              <p className="text-slate-300 text-sm">
                {chamber?.specialty} • BMDC Reg: {chamber?.bmdcRegNo}
              </p>
            </div>

            {chamber && chamber.activeDelayMinutes > 0 && (
              <div className="bg-amber-400 text-slate-950 px-4 py-3 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                Live Doctor ETA Update: Chamber starts +{chamber.activeDelayMinutes} mins late due to Hospital OT / Traffic.
              </div>
            )}

            {/* Live Queue Board */}
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="bg-white/10 backdrop-blur rounded-2xl p-4">
                <div className="text-[11px] uppercase text-emerald-300 font-bold">Now Serving</div>
                <div className="text-2xl md:text-3xl font-extrabold mt-1">
                  {inRoom ? `#${String(inRoom.serialNo).padStart(2, "0")}` : "--"}
                </div>
              </div>
              <div className="bg-white/10 backdrop-blur rounded-2xl p-4">
                <div className="text-[11px] uppercase text-emerald-300 font-bold">In Queue</div>
                <div className="text-2xl md:text-3xl font-extrabold mt-1">{waitingCount}</div>
              </div>
              <div className="bg-white/10 backdrop-blur rounded-2xl p-4">
                <div className="text-[11px] uppercase text-emerald-300 font-bold">Next Serial</div>
                <div className="text-2xl md:text-3xl font-extrabold mt-1 text-emerald-400">
                  #{String(appointments.length + 1).padStart(2, "0")}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-white/10 grid sm:grid-cols-2 gap-3 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{chamber?.chamberName}, {chamber?.address}</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{chamber?.visitingHours}</span>
              </div>
              {chamber?.phone && (
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Help Desk: {chamber.phone}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <Link href="/patient" className="underline text-emerald-300 font-semibold">
                  Download My Digital Prescription →
                </Link>
              </div>
            </div>
          </div>

          {/* Patient Benefits Strip */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="text-xs font-extrabold uppercase text-emerald-700">Zero Queue Waiting</div>
              <p className="text-xs text-slate-600 mt-1">
                Track the live serial on your phone from home and arrive right before your turn.
              </p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="text-xs font-extrabold uppercase text-emerald-700">100% Typed QR Rx</div>
              <p className="text-xs text-slate-600 mt-1">
                Crystal-clear typed medicine instructions with QR pharmacy verification—never lose a slip.
              </p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="text-xs font-extrabold uppercase text-emerald-700">Strict Medical Privacy</div>
              <p className="text-xs text-slate-600 mt-1">
                PIN-protected cloud records accessible exclusively by you and your physician.
              </p>
            </div>
          </div>
        </section>

        {/* Right Column: 1-Click Instant Serial Booking Card */}
        <section className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 shadow-lg p-6 md:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                Instant Online Serial
              </span>
              <h2 className="text-xl font-extrabold text-slate-900">Book Today's Appointment</h2>
            </div>
            <ShieldCheck className="w-7 h-7 text-emerald-600" />
          </div>

          {confirmed && (
            <div className="bg-emerald-50 border-2 border-emerald-500 rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-emerald-900 font-extrabold text-base">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                Serial #{String(confirmed.serial).padStart(2, "0")} Confirmed!
              </div>
              <p className="text-xs text-emerald-800">
                Your Prescription Access PIN is <strong>{confirmed.pin}</strong> (last 4 digits of your mobile).
              </p>
              <Link
                href="/patient"
                className="inline-block text-xs font-bold text-emerald-700 underline pt-1"
              >
                Track Live Queue & View Prescriptions →
              </Link>
            </div>
          )}

          <form onSubmit={handleQuickBook} className="space-y-4">
            {/* 1-Click Visit Type Chips */}
            <div>
              <label className="text-xs font-bold text-slate-700">1. Tap Visit Type</label>
              <div className="grid grid-cols-3 gap-2 mt-1.5">
                {(
                  [
                    ["new", "New Visit", chamber?.fees.new ?? 1000],
                    ["follow_up", "Follow-Up", chamber?.fees.follow_up ?? 600],
                    ["report", "Report Show", chamber?.fees.report ?? 0],
                  ] as const
                ).map(([key, label, fee]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setVisitType(key)}
                    className={`p-2.5 rounded-xl border text-left transition ${visitType === key
                        ? "bg-emerald-950 text-white border-emerald-950 shadow-sm"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                  >
                    <div className="text-xs font-bold">{label}</div>
                    <div className="text-sm font-extrabold mt-0.5">BDT {fee}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-700">Patient Full Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter patient's full name"
                  className="w-full mt-1 px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Mobile Number (BD)</label>
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full mt-1 px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-bold text-slate-700">Age</label>
                  <input
                    required
                    type="number"
                    min={0}
                    max={120}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="Yrs"
                    className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">Sex</label>
                  <div className="grid grid-cols-2 gap-1 mt-1">
                    {(["M", "F"] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGender(g)}
                        className={`py-2.5 rounded-xl text-xs font-bold border ${gender === g
                            ? "bg-emerald-700 text-white border-emerald-700"
                            : "bg-slate-50 text-slate-700 border-slate-200"
                          }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* 1-Click Payment Channel Chips */}
            <div>
              <label className="text-xs font-bold text-slate-700">2. Tap Payment Method</label>
              <div className="grid grid-cols-4 gap-2 mt-1.5">
                {(["bKash", "Nagad", "Card", "Cash"] as PaymentMethod[]).map((pm) => (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => setPaymentMethod(pm)}
                    className={`py-2 rounded-xl text-xs font-bold border transition ${paymentMethod === pm
                        ? "bg-emerald-700 text-white border-emerald-700"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                  >
                    {pm}
                  </button>
                ))}
              </div>
              {paymentMethod !== "Cash" && (chamber?.fees[visitType] ?? 0) > 0 && (
                <input
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder={`${paymentMethod} TrxID / Last 4 Digits (Optional)`}
                  className="w-full mt-2 px-3.5 py-2 border border-slate-200 rounded-xl text-xs"
                />
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || !today || chamber?.isChamberOpen === false}
              className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold py-3.5 rounded-xl text-sm shadow-md transition"
            >
              {submitting
                ? "Confirming Serial..."
                : `Confirm Serial #${String(appointments.length + 1).padStart(2, "0")} Now`}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}