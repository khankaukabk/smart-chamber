"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { useChamberAuth } from "@/context/AuthContext";
import {
  Appointment,
  AppointmentStatus,
  PaymentMethod,
  VisitType,
  getTodayBD,
  normalizeBDPhone,
  toWhatsAppBD,
} from "@/lib/types";
import {
  Clock,
  Download,
  Lock,
  MessageCircle,
  PlusCircle,
  Search,
  Wallet,
} from "lucide-react";

export default function FrontDeskWorkspace() {
  const { role, chamber, loading: authLoading } = useChamberAuth();
  const [today, setToday] = useState("");
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);

  // 1-Click Walk-In State
  const [patientPhone, setPatientPhone] = useState("");
  const [patientName, setPatientName] = useState("");
  const [age, setAge] = useState("35");
  const [gender, setGender] = useState<"M" | "F">("M");
  const [visitType, setVisitType] = useState<VisitType>("new");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Cash");
  const [bp, setBp] = useState("120/80");
  const [pulse, setPulse] = useState("78");
  const [temp, setTemp] = useState("98.6");
  const [weight, setWeight] = useState("65");
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [editingVitalsId, setEditingVitalsId] = useState<string | null>(null);

  useEffect(() => {
    const currentDay = getTodayBD();
    setToday(currentDay);

    if (role !== "doctor" && role !== "staff") return;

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
  }, [role]);

  // 1-Click Returning Patient Auto-Fill by Mobile Number
  async function autoLookupPatient(rawPhone: string) {
    setPatientPhone(rawPhone);
    const clean = normalizeBDPhone(rawPhone);
    if (clean.length === 11) {
      const q = query(
        collection(db, "appointments"),
        where("patientPhone", "==", clean),
        limit(1)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        const prev = snap.docs[0].data() as Appointment;
        setPatientName(prev.patientName);
        setAge(String(prev.age));
        setGender(prev.gender);
        setVisitType("follow_up");
      }
    }
  }

  async function handleWalkInCheckIn(e: React.FormEvent) {
    e.preventDefault();
    if (!chamber || !patientName.trim() || !patientPhone.trim()) return;
    setBusy(true);
    try {
      const activeDay = today || getTodayBD();
      const cleanPhone = normalizeBDPhone(patientPhone);
      const pin = cleanPhone.slice(-4) || "1234";
      const counterRef = doc(db, "chambers", "primary", "dailyCounters", activeDay);
      const apptRef = doc(collection(db, "appointments"));

      await runTransaction(db, async (tx) => {
        const snap = await tx.get(counterRef);
        const nextSerial = snap.exists() ? (snap.data().lastSerial || 0) + 1 : 1;
        tx.set(counterRef, { lastSerial: nextSerial }, { merge: true });
        tx.set(apptRef, {
          chamberId: "primary",
          date: activeDay,
          serialNo: nextSerial,
          patientName: patientName.trim(),
          patientPhone: cleanPhone,
          accessPin: pin,
          age: Number(age) || 35,
          gender,
          visitType,
          status: "waiting",
          vitals: {
            bp,
            pulse,
            temp,
            weight,
            spo2: "98%",
            chiefComplaint: chiefComplaint.trim() || "Walk-in Consultation",
          },
          feeAmount: chamber.fees[visitType],
          paymentMethod,
          paymentStatus: "paid",
          bookedBy: "front_desk",
          createdAt: Date.now(),
        } satisfies Appointment);
      });

      setPatientName("");
      setPatientPhone("");
      setChiefComplaint("");
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(id: string, status: AppointmentStatus) {
    await updateDoc(doc(db, "appointments", id), { status, paymentStatus: "paid" });
  }

  async function saveQuickVitals(a: Appointment) {
    if (!a.id) return;
    await updateDoc(doc(db, "appointments", a.id), {
      vitals: a.vitals,
      status: a.status === "en_route" ? "waiting" : a.status,
      paymentStatus: "paid",
    });
    setEditingVitalsId(null);
  }

  async function broadcastDelay(mins: number) {
    await updateDoc(doc(db, "chambers", "primary"), { activeDelayMinutes: mins });
  }

  function exportDailyLedgerCSV() {
    const headers = ["Serial", "Date", "Patient", "Phone", "VisitType", "Method", "Fee_BDT", "Status"];
    const rows = appointments.map((a) => [
      a.serialNo,
      a.date,
      `"${a.patientName}"`,
      a.patientPhone,
      a.visitType,
      a.paymentMethod,
      a.feeAmount,
      a.status,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `chamber-ledger-${today}.csv`;
    link.click();
  }

  if (authLoading) {
    return <div className="p-16 text-center text-sm text-slate-500">Loading Front Desk...</div>;
  }

  if (role !== "staff" && role !== "doctor") {
    return (
      <main className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-lg space-y-4">
          <Lock className="w-10 h-10 text-emerald-700 mx-auto" />
          <h1 className="text-xl font-extrabold">Authorized Staff Only</h1>
          <p className="text-xs text-slate-500">
            Sign in with an authorized Front-Desk or Physician account to manage serials and daily fee collections.
          </p>
          <Link
            href="/login"
            className="inline-block bg-emerald-600 text-white font-bold px-5 py-2.5 rounded-xl text-sm"
          >
            Go to Staff / Doctor Login →
          </Link>
        </div>
      </main>
    );
  }

  const paidAppointments = appointments.filter((a) => a.status !== "cancelled");
  const totalRevenue = paidAppointments.reduce((s, a) => s + (a.feeAmount || 0), 0);
  const sumBy = (m: PaymentMethod) =>
    paidAppointments.filter((a) => a.paymentMethod === m).reduce((s, a) => s + a.feeAmount, 0);

  const filteredQueue = appointments.filter(
    (a) =>
      a.patientName.toLowerCase().includes(filter.toLowerCase()) ||
      a.patientPhone.includes(filter) ||
      String(a.serialNo) === filter.trim()
  );

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Top Action Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-extrabold uppercase text-emerald-700">
            1-Click Front Desk Operations • {today}
          </span>
          <h1 className="text-xl font-extrabold text-slate-900">
            {chamber?.chamberName} — Queue & Billing Desk
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-100 p-1.5 rounded-xl text-xs">
            <Clock className="w-4 h-4 text-slate-600 ml-1" />
            <span className="font-bold mr-1">Doctor ETA:</span>
            {[0, 15, 30, 60].map((m) => (
              <button
                key={m}
                onClick={() => broadcastDelay(m)}
                className={`px-2.5 py-1 rounded-lg font-bold transition ${(chamber?.activeDelayMinutes || 0) === m
                    ? "bg-emerald-700 text-white"
                    : "hover:bg-slate-200 text-slate-700"
                  }`}
              >
                {m === 0 ? "On Time" : `+${m}m`}
              </button>
            ))}
          </div>
          <button
            onClick={exportDailyLedgerCSV}
            className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV Ledger
          </button>
        </div>
      </div>

      {/* Real-Time Payment Audit Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-emerald-950 text-white p-4 rounded-2xl">
          <div className="text-xs text-emerald-300 flex items-center gap-1 font-semibold">
            <Wallet className="w-3.5 h-3.5" /> Today's Total
          </div>
          <div className="text-2xl font-extrabold mt-0.5">BDT {totalRevenue.toLocaleString()}</div>
        </div>
        {(["Cash", "bKash", "Nagad", "Card"] as PaymentMethod[]).map((m) => (
          <div key={m} className="bg-white p-4 rounded-2xl border border-slate-200">
            <div className="text-xs text-slate-500 font-bold">{m} Desk</div>
            <div className="text-xl font-extrabold text-slate-900 mt-0.5">
              BDT {sumBy(m).toLocaleString()}
            </div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: 1-Click Walk-In Check-In */}
        <form
          onSubmit={handleWalkInCheckIn}
          className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200 space-y-4 h-fit"
        >
          <h2 className="font-extrabold text-base flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-emerald-600" /> 1-Click Walk-In Check-In
          </h2>

          <div>
            <label className="text-xs font-bold text-slate-600">
              Mobile Number (Auto-fills returning patient)
            </label>
            <input
              required
              value={patientPhone}
              onChange={(e) => autoLookupPatient(e.target.value)}
              placeholder="017XXXXXXXX"
              className="w-full mt-1 px-3 py-2 border rounded-xl text-sm font-semibold"
            />
          </div>

          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-7">
              <label className="text-xs font-bold text-slate-600">Patient Name</label>
              <input
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Full Name"
                className="w-full mt-1 px-3 py-2 border rounded-xl text-sm"
              />
            </div>
            <div className="col-span-2">
              <label className="text-xs font-bold text-slate-600">Age</label>
              <input
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full mt-1 px-2 py-2 border rounded-xl text-sm text-center"
              />
            </div>
            <div className="col-span-3">
              <label className="text-xs font-bold text-slate-600">Sex</label>
              <div className="grid grid-cols-2 gap-1 mt-1">
                {(["M", "F"] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={`py-2 rounded-lg text-xs font-bold border ${gender === g ? "bg-slate-900 text-white" : "bg-slate-50"
                      }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 1-Click Visit Type Chips */}
          <div>
            <label className="text-xs font-bold text-slate-600">Visit Category</label>
            <div className="grid grid-cols-3 gap-1.5 mt-1">
              {(
                [
                  ["new", `New (${chamber?.fees.new ?? 1000})`],
                  ["follow_up", `Follow (${chamber?.fees.follow_up ?? 600})`],
                  ["report", `Report (${chamber?.fees.report ?? 0})`],
                ] as const
              ).map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVisitType(v)}
                  className={`py-2 rounded-xl text-xs font-bold border ${visitType === v
                      ? "bg-emerald-700 text-white border-emerald-700"
                      : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* 1-Click Payment Chips */}
          <div>
            <label className="text-xs font-bold text-slate-600">Fee Received Via</label>
            <div className="grid grid-cols-4 gap-1.5 mt-1">
              {(["Cash", "bKash", "Nagad", "Card"] as PaymentMethod[]).map((pm) => (
                <button
                  key={pm}
                  type="button"
                  onClick={() => setPaymentMethod(pm)}
                  className={`py-2 rounded-xl text-xs font-bold border ${paymentMethod === pm
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                >
                  {pm}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Vitals Grid */}
          <div className="grid grid-cols-4 gap-2">
            <div>
              <label className="text-[11px] font-bold text-slate-500">BP</label>
              <input
                value={bp}
                onChange={(e) => setBp(e.target.value)}
                className="w-full mt-0.5 px-2 py-1.5 border rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-500">Pulse</label>
              <input
                value={pulse}
                onChange={(e) => setPulse(e.target.value)}
                className="w-full mt-0.5 px-2 py-1.5 border rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-500">Temp °F</label>
              <input
                value={temp}
                onChange={(e) => setTemp(e.target.value)}
                className="w-full mt-0.5 px-2 py-1.5 border rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-500">Wt (kg)</label>
              <input
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="w-full mt-0.5 px-2 py-1.5 border rounded-lg text-xs"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600">Chief Complaint</label>
            <input
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="Tap or type primary reason"
              className="w-full mt-1 px-3 py-2 border rounded-xl text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={busy || !today}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-3 rounded-xl text-sm transition"
          >
            {busy ? "Assigning Serial..." : "1-Click Issue Serial & Check In"}
          </button>
        </form>

        {/* Right: Live Synchronized Queue */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-extrabold text-base">
              Today's Active Serials ({appointments.length})
            </h2>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Search serial, name, phone..."
                className="pl-9 pr-3 py-1.5 border rounded-xl text-xs w-full sm:w-64"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredQueue.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500">
                No serials registered for today yet. Online bookings and walk-ins appear here instantaneously.
              </div>
            ) : (
              filteredQueue.map((a) => (
                <div key={a.id} className="p-4 space-y-3 hover:bg-slate-50/70">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`font-extrabold text-sm px-3 py-2 rounded-xl shrink-0 ${a.status === "in_room"
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-900 text-white"
                          }`}
                      >
                        #{String(a.serialNo).padStart(2, "0")}
                      </div>
                      <div>
                        <div className="font-bold text-slate-900 flex flex-wrap items-center gap-2">
                          <span>
                            {a.patientName}, {a.age}{a.gender}
                          </span>
                          <span className="text-[11px] uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                            {a.visitType.replace("_", "-")}
                          </span>
                          <span className="text-[11px] text-emerald-700 font-bold">
                            BDT {a.feeAmount} ({a.paymentMethod})
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          Phone: <strong>{a.patientPhone}</strong> (PIN: {a.accessPin}) • BP: {a.vitals.bp} | Pulse: {a.vitals.pulse} | {a.vitals.chiefComplaint}
                        </div>
                      </div>
                    </div>

                    {/* 1-Click Status & WhatsApp Alert Actions */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <a
                        href={`https://wa.me/${toWhatsAppBD(
                          a.patientPhone
                        )}?text=${encodeURIComponent(
                          `Assalamu Alaikum ${a.patientName}, your Serial #${String(
                            a.serialNo
                          ).padStart(2, "0")} at ${chamber?.chamberName} (${chamber?.doctorName
                          }) is coming up soon. Please be ready at the chamber.`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        title="1-Click WhatsApp Queue Alert"
                        className="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 px-2.5 py-1.5 rounded-lg text-xs font-bold"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> Alert
                      </a>
                      <button
                        onClick={() => setEditingVitalsId(editingVitalsId === a.id ? null : a.id || null)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700"
                      >
                        Vitals
                      </button>
                      {(["waiting", "in_room", "completed"] as AppointmentStatus[]).map((st) => (
                        <button
                          key={st}
                          onClick={() => a.id && setStatus(a.id, st)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold capitalize transition ${a.status === st
                              ? "bg-emerald-600 text-white"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                            }`}
                        >
                          {st === "waiting" ? "Arrived" : st === "in_room" ? "In Room" : "Done"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Inline 1-Click Vitals Drawer for Online Bookings arriving at Desk */}
                  {editingVitalsId === a.id && (
                    <div className="bg-slate-100 p-3 rounded-xl grid sm:grid-cols-5 gap-2 items-end">
                      <div>
                        <label className="text-[11px] font-bold">BP</label>
                        <input
                          defaultValue={a.vitals.bp}
                          onChange={(e) => (a.vitals.bp = e.target.value)}
                          className="w-full px-2 py-1.5 rounded border bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold">Pulse</label>
                        <input
                          defaultValue={a.vitals.pulse}
                          onChange={(e) => (a.vitals.pulse = e.target.value)}
                          className="w-full px-2 py-1.5 rounded border bg-white text-xs"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="text-[11px] font-bold">Chief Complaint</label>
                        <input
                          defaultValue={a.vitals.chiefComplaint}
                          onChange={(e) => (a.vitals.chiefComplaint = e.target.value)}
                          className="w-full px-2 py-1.5 rounded border bg-white text-xs"
                        />
                      </div>
                      <button
                        onClick={() => saveQuickVitals(a)}
                        className="bg-emerald-700 text-white text-xs font-bold py-1.5 px-3 rounded-lg"
                      >
                        Save & Mark Arrived
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </main>
  );
}