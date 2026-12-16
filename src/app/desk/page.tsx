"use client";

import { useEffect, useState } from "react";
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
import { toast } from "sonner";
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
import { Download, MessageCircle, Search } from "lucide-react";

export default function FrontDeskGlassPage() {
  const { chamber } = useChamberAuth();
  const [today, setToday] = useState("");
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);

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
        toast.info(`Returning patient: ${prev.patientName}`);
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
      let assigned = 1;

      await runTransaction(db, async (tx) => {
        const snap = await tx.get(counterRef);
        assigned = snap.exists() ? (snap.data().lastSerial || 0) + 1 : 1;
        tx.set(counterRef, { lastSerial: assigned }, { merge: true });
        tx.set(apptRef, {
          chamberId: "primary",
          date: activeDay,
          serialNo: assigned,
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
            chiefComplaint: chiefComplaint.trim() || "Consultation",
          },
          feeAmount: chamber.fees[visitType],
          paymentMethod,
          paymentStatus: "paid",
          bookedBy: "front_desk",
          createdAt: Date.now(),
        } satisfies Appointment);
      });

      toast.success(`Checked in Serial #${String(assigned).padStart(2, "0")}`);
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
    toast.success("Vitals updated");
  }

  async function broadcastDelay(mins: number) {
    await updateDoc(doc(db, "chambers", "primary"), { activeDelayMinutes: mins });
    toast.info(mins === 0 ? "Schedule set to On Time" : `Broadcasted +${mins}m delay`);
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
    link.download = `ledger-${today}.csv`;
    link.click();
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
    <main className="max-w-6xl mx-auto px-3.5 sm:px-4 pt-5 sm:pt-8 pb-6 space-y-5">
      {/* Header Sheet */}
      <div className="liquid-glass rounded-[24px] sm:rounded-[28px] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[12px] font-medium text-[#6e6e73] tabular">Reception Desk · {today}</div>
            <h1 className="text-xl sm:text-2xl font-semibold text-[#1d1d1f] mt-0.5">
              Queue & Daily Ledger
            </h1>
          </div>
          <button
            onClick={exportDailyLedgerCSV}
            className="lg:hidden inline-flex items-center gap-1.5 bg-[#1d1d1f] text-white text-[12px] font-medium px-3.5 py-2 rounded-full"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="apple-segment-track flex items-center gap-1 w-full sm:w-auto justify-between">
            <span className="text-[12px] font-medium text-[#6e6e73] px-2.5">ETA</span>
            {[0, 15, 30, 60].map((m) => (
              <button
                key={m}
                onClick={() => broadcastDelay(m)}
                className={`flex-1 sm:flex-none px-2.5 py-1.5 rounded-[10px] text-[12px] font-medium transition cursor-pointer ${(chamber?.activeDelayMinutes || 0) === m
                    ? "apple-segment-active font-semibold"
                    : "text-[#515154]"
                  }`}
              >
                {m === 0 ? "On Time" : `+${m}m`}
              </button>
            ))}
          </div>
          <button
            onClick={exportDailyLedgerCSV}
            className="hidden lg:inline-flex items-center gap-1.5 bg-[#1d1d1f] hover:bg-black text-white text-[12.5px] font-medium px-4 py-2 rounded-full transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
      </div>

      {/* Responsive Glass Ledger Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 sm:gap-3.5">
        <div className="col-span-2 sm:col-span-1 liquid-glass rounded-[20px] p-4 border-[#0071e3]/25 bg-[#0071e3]/[0.07]">
          <div className="text-[12px] text-[#0071e3] font-medium">Total Collection</div>
          <div className="text-2xl font-semibold text-[#1d1d1f] mt-0.5 tabular">
            ৳{totalRevenue.toLocaleString()}
          </div>
        </div>
        {(["Cash", "bKash", "Nagad", "Card"] as PaymentMethod[]).map((m) => (
          <div key={m} className="liquid-glass rounded-[20px] p-3.5 sm:p-4">
            <div className="text-[11.5px] text-[#6e6e73] font-medium">{m}</div>
            <div className="text-lg sm:text-xl font-semibold text-[#1d1d1f] mt-0.5 tabular">
              ৳{sumBy(m).toLocaleString()}
            </div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Walk-In Form */}
        <form
          onSubmit={handleWalkInCheckIn}
          className="lg:col-span-4 liquid-glass rounded-[24px] sm:rounded-[28px] p-5 sm:p-6 space-y-4"
        >
          <h2 className="font-semibold text-[17px] text-[#1d1d1f]">Walk-In Check-In</h2>

          <div>
            <label className="text-[12px] font-medium text-[#515154]">Mobile (Auto-fills returning)</label>
            <input
              required
              type="tel"
              inputMode="numeric"
              value={patientPhone}
              onChange={(e) => autoLookupPatient(e.target.value)}
              placeholder="017XXXXXXXX"
              className="liquid-inset w-full mt-1 px-3.5 py-2.5 rounded-[12px] tabular"
            />
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-[12px] font-medium text-[#515154]">Patient Name</label>
              <input
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Full name"
                className="liquid-inset w-full mt-1 px-3.5 py-2.5 rounded-[12px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[12px] font-medium text-[#515154]">Age</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="liquid-inset w-full mt-1 px-3 py-2 rounded-[12px] tabular"
                />
              </div>
              <div>
                <label className="text-[12px] font-medium text-[#515154]">Sex</label>
                <div className="apple-segment-track grid grid-cols-2 mt-1 h-[40px] items-center">
                  {(["M", "F"] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGender(g)}
                      className={`h-full rounded-[9px] text-[12px] font-semibold ${gender === g ? "apple-segment-active" : "text-[#515154]"
                        }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="text-[12px] font-medium text-[#515154]">Visit Type</label>
            <div className="apple-segment-track grid grid-cols-3 gap-1 mt-1">
              {(
                [
                  ["new", "New"],
                  ["follow_up", "Follow"],
                  ["report", "Report"],
                ] as const
              ).map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVisitType(v)}
                  className={`py-2 rounded-[9px] text-[12px] font-medium cursor-pointer ${visitType === v ? "apple-segment-active font-semibold" : "text-[#515154]"
                    }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[12px] font-medium text-[#515154]">Payment</label>
            <div className="apple-segment-track grid grid-cols-4 gap-1 mt-1">
              {(["Cash", "bKash", "Nagad", "Card"] as PaymentMethod[]).map((pm) => (
                <button
                  key={pm}
                  type="button"
                  onClick={() => setPaymentMethod(pm)}
                  className={`py-2 rounded-[9px] text-[11.5px] font-medium cursor-pointer ${paymentMethod === pm ? "apple-segment-active font-semibold" : "text-[#515154]"
                    }`}
                >
                  {pm}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              ["BP", bp, setBp],
              ["Pulse", pulse, setPulse],
              ["Temp °F", temp, setTemp],
              ["Wt kg", weight, setWeight],
            ].map(([lbl, val, setter]) => (
              <div key={lbl as string}>
                <label className="text-[11px] font-medium text-[#6e6e73]">{lbl as string}</label>
                <input
                  value={val as string}
                  onChange={(e) => (setter as (v: string) => void)(e.target.value)}
                  className="liquid-inset w-full mt-0.5 px-2.5 py-1.5 rounded-[10px] tabular"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="text-[12px] font-medium text-[#515154]">Chief Complaint</label>
            <input
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="Primary reason for visit"
              className="liquid-inset w-full mt-1 px-3.5 py-2.5 rounded-[12px]"
            />
          </div>

          <button
            type="submit"
            disabled={busy || !today}
            className="apple-btn-primary w-full font-semibold py-3.5 rounded-full text-[14px] cursor-pointer"
          >
            {busy ? "Checking In..." : "Issue Serial & Check In"}
          </button>
        </form>

        {/* Queue Sheet */}
        <div className="lg:col-span-8 liquid-glass rounded-[24px] sm:rounded-[28px] overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-black/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-semibold text-[17px] text-[#1d1d1f]">
              Active Queue <span className="text-[#6e6e73] font-normal tabular">({appointments.length})</span>
            </h2>
            <div className="relative">
              <Search className="w-4 h-4 text-[#6e6e73] absolute left-3.5 top-3 sm:top-2.5" />
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Search serial, name, phone..."
                className="liquid-inset pl-9 pr-3.5 py-2 sm:py-1.5 rounded-full w-full sm:w-64"
              />
            </div>
          </div>

          <div className="divide-y divide-black/[0.05]">
            {filteredQueue.length === 0 ? (
              <div className="p-12 text-center text-[13.5px] text-[#6e6e73]">
                No serials registered for today yet.
              </div>
            ) : (
              filteredQueue.map((a) => (
                <div key={a.id} className="p-4 sm:px-5 space-y-3 hover:bg-white/40 transition">
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`font-semibold text-[13px] px-3 py-2 rounded-2xl tabular shrink-0 ${a.status === "in_room"
                            ? "bg-[#0071e3] text-white shadow-sm"
                            : "bg-black/[0.06] text-[#1d1d1f]"
                          }`}
                      >
                        #{String(a.serialNo).padStart(2, "0")}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-[14.5px] text-[#1d1d1f] flex flex-wrap items-center gap-1.5">
                          <span className="truncate">{a.patientName}, {a.age}{a.gender}</span>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-black/[0.05] text-[#515154] capitalize">
                            {a.visitType.replace("_", "-")}
                          </span>
                          <span className="text-[12px] text-[#0071e3] font-medium tabular">
                            ৳{a.feeAmount} · {a.paymentMethod}
                          </span>
                        </div>
                        <div className="text-[12px] text-[#6e6e73] mt-0.5 tabular leading-relaxed">
                          {a.patientPhone} (PIN {a.accessPin}) · BP {a.vitals.bp} · {a.vitals.chiefComplaint}
                        </div>
                      </div>
                    </div>

                    {/* Touch-Friendly Mobile Action Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        <a
                          href={`https://wa.me/${toWhatsAppBD(
                            a.patientPhone
                          )}?text=${encodeURIComponent(
                            `Hello ${a.patientName}, your Serial #${String(a.serialNo).padStart(
                              2,
                              "0"
                            )} at ${chamber?.chamberName} is coming up shortly.`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[12px] font-medium bg-[#34c759]/12 text-[#1e7e34]"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> Alert
                        </a>
                        <button
                          onClick={() => setEditingVitalsId(editingVitalsId === a.id ? null : a.id || null)}
                          className="px-3 py-1.5 rounded-full text-[12px] font-medium bg-black/[0.05] text-[#1d1d1f]"
                        >
                          Vitals
                        </button>
                      </div>

                      <div className="apple-segment-track flex items-center gap-0.5">
                        {(["waiting", "in_room", "completed"] as AppointmentStatus[]).map((st) => (
                          <button
                            key={st}
                            onClick={() => a.id && setStatus(a.id, st)}
                            className={`px-2.5 py-1 rounded-[9px] text-[11.5px] font-medium transition cursor-pointer ${a.status === st ? "apple-segment-active font-semibold" : "text-[#515154]"
                              }`}
                          >
                            {st === "waiting" ? "Waiting" : st === "in_room" ? "In Room" : "Done"}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {editingVitalsId === a.id && (
                    <div className="rounded-2xl bg-white/75 border border-white p-3.5 grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-end">
                      <div>
                        <label className="text-[11px] font-medium text-[#6e6e73]">BP</label>
                        <input
                          defaultValue={a.vitals.bp}
                          onChange={(e) => (a.vitals.bp = e.target.value)}
                          className="liquid-inset w-full px-2.5 py-2 rounded-[10px]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-medium text-[#6e6e73]">Pulse</label>
                        <input
                          defaultValue={a.vitals.pulse}
                          onChange={(e) => (a.vitals.pulse = e.target.value)}
                          className="liquid-inset w-full px-2.5 py-2 rounded-[10px]"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="text-[11px] font-medium text-[#6e6e73]">Chief Complaint</label>
                        <input
                          defaultValue={a.vitals.chiefComplaint}
                          onChange={(e) => (a.vitals.chiefComplaint = e.target.value)}
                          className="liquid-inset w-full px-2.5 py-2 rounded-[10px]"
                        />
                      </div>
                      <button
                        onClick={() => saveQuickVitals(a)}
                        className="col-span-2 sm:col-span-1 apple-btn-primary text-[13px] font-semibold py-2 px-3 rounded-full"
                      >
                        Save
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