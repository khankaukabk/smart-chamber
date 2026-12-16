"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { collection, getDocs, onSnapshot, query, where } from "firebase/firestore";
import { QRCodeSVG } from "qrcode.react";
import { db } from "@/lib/firebase/client";
import { useChamberAuth } from "@/context/AuthContext";
import {
  Appointment,
  Prescription,
  getTodayBD,
  normalizeBDPhone,
} from "@/lib/types";
import { Lock, Printer, Search } from "lucide-react";

export default function PatientRecordsGlassPage() {
  const { chamber } = useChamberAuth();
  const [today, setToday] = useState("");
  const [origin, setOrigin] = useState("");
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [mySerials, setMySerials] = useState<Appointment[]>([]);
  const [myPrescriptions, setMyPrescriptions] = useState<Prescription[]>([]);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    const currentDay = getTodayBD();
    setToday(currentDay);
    setOrigin(window.location.origin);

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

  const nowServing = appointments.find((a) => a.status === "in_room");

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    const cleanPhone = normalizeBDPhone(phone);
    if (!cleanPhone) return;

    const todayMine = appointments.filter(
      (a) => a.patientPhone === cleanPhone && (!pin || a.accessPin === pin.trim())
    );
    setMySerials(todayMine);

    const q = query(
      collection(db, "prescriptions"),
      where("patientPhone", "==", cleanPhone)
    );
    const snap = await getDocs(q);
    const list = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Prescription) }))
      .filter((rx) => !rx.accessPin || rx.accessPin === pin.trim());
    list.sort((a, b) => b.createdAt - a.createdAt);
    setMyPrescriptions(list);
    setSearched(true);
  }

  return (
    <main className="max-w-4xl mx-auto px-4 pt-8 pb-16 space-y-6">
      {/* Header Glass Sheet */}
      <section className="print:hidden liquid-glass rounded-[28px] p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[12px] font-medium text-[#6e6e73]">Health Records & Live Queue</div>
          <h1 className="text-2xl font-semibold text-[#1d1d1f] mt-0.5">
            {chamber?.doctorName || "Specialist Chamber"}
          </h1>
          <p className="text-[13px] text-[#6e6e73]">{chamber?.chamberName}</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-white/75 border border-white px-5 py-2.5 text-center">
            <div className="text-[11px] text-[#6e6e73] font-medium">Now Serving</div>
            <div className="text-2xl font-semibold text-[#0071e3] tabular">
              {nowServing ? `#${String(nowServing.serialNo).padStart(2, "0")}` : "—"}
            </div>
          </div>
          <Link
            href="/"
            className="apple-btn-primary font-semibold px-4 py-2.5 rounded-full text-[13px]"
          >
            Book Serial
          </Link>
        </div>
      </section>

      {/* PIN Lookup */}
      <form
        onSubmit={handleLookup}
        className="print:hidden liquid-glass rounded-[24px] p-5 flex flex-col sm:flex-row items-end gap-3"
      >
        <div className="w-full sm:flex-1">
          <label className="text-[12px] font-medium text-[#515154]">Mobile Number</label>
          <input
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="017XXXXXXXX"
            className="liquid-inset w-full mt-1 px-3.5 py-2.5 rounded-[14px] text-[14px] tabular"
          />
        </div>
        <div className="w-full sm:w-44">
          <label className="text-[12px] font-medium text-[#515154] flex items-center gap-1">
            <Lock className="w-3 h-3" /> 4-Digit PIN
          </label>
          <input
            required
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Last 4 digits"
            className="liquid-inset w-full mt-1 px-3.5 py-2.5 rounded-[14px] text-[14px] tabular"
          />
        </div>
        <button
          type="submit"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 bg-[#1d1d1f] hover:bg-black text-white font-semibold px-6 py-2.5 rounded-full text-[13.5px] transition cursor-pointer"
        >
          <Search className="w-3.5 h-3.5" /> View Records
        </button>
      </form>

      {/* Active Serial Status */}
      {mySerials.length > 0 && (
        <section className="print:hidden space-y-2.5">
          {mySerials.map((s) => {
            const ahead = appointments.filter(
              (a) =>
                a.serialNo < s.serialNo &&
                (a.status === "waiting" || a.status === "en_route" || a.status === "in_room")
            ).length;
            return (
              <div
                key={s.id}
                className="liquid-glass rounded-[24px] p-5 flex flex-wrap items-center justify-between gap-3 border-[#0071e3]/25"
              >
                <div>
                  <div className="text-[12px] text-[#0071e3] font-medium">Today's Serial ({today})</div>
                  <div className="text-lg font-semibold text-[#1d1d1f] tabular">
                    #{String(s.serialNo).padStart(2, "0")} — {s.patientName}
                  </div>
                </div>
                <div className="text-right">
                  <span className="bg-[#0071e3] text-white text-[11.5px] font-medium px-3 py-1 rounded-full capitalize">
                    {s.status.replace("_", " ")}
                  </span>
                  <div className="text-[12px] text-[#6e6e73] mt-1 tabular">
                    {s.status === "completed"
                      ? "Consultation completed"
                      : `${ahead} ahead · ~${ahead * 8 + (chamber?.activeDelayMinutes || 0)} min wait`}
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Prescriptions */}
      <section className="space-y-4">
        {searched && myPrescriptions.length === 0 && (
          <div className="liquid-glass rounded-[24px] p-12 text-center text-[13.5px] text-[#6e6e73]">
            No prescriptions found for that mobile number and PIN.
          </div>
        )}

        {myPrescriptions.map((rx) => (
          <div key={rx.id} className="liquid-glass rounded-[28px] p-6 md:p-8 space-y-5">
            <div className="flex items-start justify-between border-b border-black/10 pb-4 gap-4">
              <div>
                <h2 className="text-xl font-semibold text-[#1d1d1f]">{rx.doctorName}</h2>
                <p className="text-[12.5px] font-medium text-[#0071e3]">{rx.doctorQualifications}</p>
                <p className="text-[12px] text-[#6e6e73]">
                  BMDC Reg. {rx.bmdcRegNo} · {rx.chamberName}, {rx.chamberAddress}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {rx.id && origin && (
                  <QRCodeSVG value={`${origin}/verify?rx=${rx.id}`} size={54} />
                )}
                <button
                  onClick={() => window.print()}
                  className="print:hidden inline-flex items-center gap-1.5 bg-black/[0.06] hover:bg-black/[0.1] text-[#1d1d1f] text-[12px] font-medium px-3.5 py-2 rounded-full"
                >
                  <Printer className="w-3.5 h-3.5" /> Print PDF
                </button>
              </div>
            </div>

            <div className="flex flex-wrap justify-between text-[12.5px] bg-white/60 p-3 rounded-2xl border border-white gap-2 tabular">
              <span><strong>Patient:</strong> {rx.patientName} ({rx.age}{rx.gender})</span>
              <span><strong>Date:</strong> {rx.date} (#{String(rx.serialNo).padStart(2, "0")})</span>
              <span><strong>Vitals:</strong> {rx.vitalsSummary}</span>
            </div>

            <div className="text-[13.5px] text-[#1d1d1f]">
              <span className="text-[#6e6e73]">Diagnosis:</span> <strong>{rx.diagnosis}</strong>
            </div>

            <div className="space-y-2">
              {rx.medicines.map((m, i) => (
                <div key={i} className="p-3.5 rounded-2xl bg-white/70 border border-white flex justify-between items-center text-[13.5px]">
                  <div>
                    <div className="font-semibold text-[#1d1d1f]">{m.name}</div>
                    <div className="text-[12px] text-[#6e6e73]">{m.instruction}</div>
                  </div>
                  <div className="text-right tabular">
                    <div className="font-semibold text-[#0071e3]">{m.dosage}</div>
                    <div className="text-[12px] text-[#6e6e73]">{m.duration}</div>
                  </div>
                </div>
              ))}
            </div>

            {rx.testsRecommended?.length > 0 && (
              <div className="text-[12.5px] text-[#515154]">
                <strong>Investigations:</strong> {rx.testsRecommended.join(", ")}
              </div>
            )}

            <div className="text-[12.5px] text-[#515154] border-t border-black/[0.06] pt-3 flex flex-wrap justify-between gap-2">
              <span><strong>Advice:</strong> {rx.advice}</span>
              <span className="font-semibold text-[#1d1d1f]">Follow-Up: {rx.followUpDays} Days</span>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}