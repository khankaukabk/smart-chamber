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
import { AlertTriangle, FileText, Lock, Printer, Search } from "lucide-react";

export default function PatientPortalVault() {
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
    <main className="max-w-5xl mx-auto px-4 py-8 space-y-8">
      {/* Live Queue Status Header */}
      <section className="print:hidden bg-emerald-950 text-white rounded-3xl p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="text-emerald-400 text-xs font-extrabold uppercase">
            24/7 Self-Service Patient Portal
          </span>
          <h1 className="text-2xl font-extrabold">{chamber?.doctorName || "Specialist Chamber"}</h1>
          <p className="text-xs text-slate-300">{chamber?.chamberName} • {chamber?.address}</p>
          {chamber && chamber.activeDelayMinutes > 0 && (
            <div className="mt-2 inline-flex items-center gap-1.5 bg-amber-400 text-slate-950 text-xs font-bold px-3 py-1 rounded-full">
              <AlertTriangle className="w-3.5 h-3.5" /> Doctor running +{chamber.activeDelayMinutes}m late
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <div className="bg-white/10 px-5 py-3 rounded-2xl text-center">
            <div className="text-[11px] uppercase text-emerald-300 font-bold">Now In Room</div>
            <div className="text-3xl font-extrabold">
              {nowServing ? `#${String(nowServing.serialNo).padStart(2, "0")}` : "--"}
            </div>
          </div>
          <Link
            href="/"
            className="bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-extrabold px-4 py-3 rounded-2xl text-xs"
          >
            + Book Serial
          </Link>
        </div>
      </section>

      {/* PIN-Protected Lookup */}
      <form
        onSubmit={handleLookup}
        className="print:hidden bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-end gap-3"
      >
        <div className="w-full sm:flex-1">
          <label className="text-xs font-bold text-slate-700">Registered Mobile Number</label>
          <input
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="017XXXXXXXX"
            className="w-full mt-1 px-3.5 py-2.5 border rounded-xl text-sm"
          />
        </div>
        <div className="w-full sm:w-44">
          <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
            <Lock className="w-3 h-3" /> 4-Digit Privacy PIN
          </label>
          <input
            required
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Last 4 digits"
            className="w-full mt-1 px-3.5 py-2.5 border rounded-xl text-sm"
          />
        </div>
        <button
          type="submit"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-emerald-700 text-white font-extrabold px-6 py-2.5 rounded-xl text-sm transition"
        >
          <Search className="w-4 h-4" /> Access My Records
        </button>
      </form>

      {/* Today's Active Serial Status for This Patient */}
      {mySerials.length > 0 && (
        <section className="print:hidden space-y-2">
          {mySerials.map((s) => {
            const ahead = appointments.filter(
              (a) =>
                a.serialNo < s.serialNo &&
                (a.status === "waiting" || a.status === "en_route" || a.status === "in_room")
            ).length;
            return (
              <div
                key={s.id}
                className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-extrabold uppercase text-emerald-800">
                    Your Active Serial Today ({today})
                  </div>
                  <div className="text-lg font-extrabold text-slate-900">
                    Serial #{String(s.serialNo).padStart(2, "0")} — {s.patientName}
                  </div>
                </div>
                <div className="text-right">
                  <span className="bg-emerald-700 text-white text-xs font-bold px-3 py-1 rounded-full capitalize">
                    {s.status.replace("_", " ")}
                  </span>
                  <div className="text-xs text-emerald-900 font-semibold mt-1">
                    {s.status === "completed"
                      ? "Visit Completed"
                      : `${ahead} patient(s) ahead (~${ahead * 8 + (chamber?.activeDelayMinutes || 0)} mins ETA)`}
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Digital Prescriptions List */}
      <section className="space-y-4">
        {searched && myPrescriptions.length === 0 && (
          <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center text-sm text-slate-500">
            No prescriptions found matching that mobile number and 4-digit PIN.
          </div>
        )}

        {myPrescriptions.map((rx) => (
          <div
            key={rx.id}
            className="bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-5"
          >
            <div className="flex items-start justify-between border-b-2 border-emerald-900 pb-4 gap-4">
              <div>
                <h2 className="text-xl font-extrabold text-emerald-950">{rx.doctorName}</h2>
                <p className="text-xs font-bold text-slate-700">{rx.doctorQualifications}</p>
                <p className="text-xs text-slate-500">
                  BMDC Reg: {rx.bmdcRegNo} • {rx.chamberName}, {rx.chamberAddress}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {rx.id && origin && (
                  <QRCodeSVG value={`${origin}/verify?rx=${rx.id}`} size={58} />
                )}
                <button
                  onClick={() => window.print()}
                  className="print:hidden inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-3 py-2 rounded-xl"
                >
                  <Printer className="w-4 h-4" /> Print PDF
                </button>
              </div>
            </div>

            <div className="flex flex-wrap justify-between text-xs bg-slate-50 p-3 rounded-xl border border-slate-200 gap-2">
              <span><strong>Patient:</strong> {rx.patientName} ({rx.age}{rx.gender})</span>
              <span><strong>Date:</strong> {rx.date} (Serial #{String(rx.serialNo).padStart(2, "0")})</span>
              <span><strong>Vitals:</strong> {rx.vitalsSummary}</span>
            </div>

            <div className="text-xs text-slate-800">
              <strong>Diagnosis:</strong> {rx.diagnosis}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-extrabold uppercase text-emerald-800 flex items-center gap-1">
                <FileText className="w-3.5 h-3.5" /> Prescribed Medications
              </div>
              {rx.medicines.map((m, i) => (
                <div key={i} className="p-3 rounded-xl border border-slate-200 flex justify-between items-center text-sm">
                  <div>
                    <div className="font-bold text-slate-900">{m.name}</div>
                    <div className="text-xs text-slate-600">{m.instruction}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-extrabold text-emerald-700">{m.dosage}</div>
                    <div className="text-xs text-slate-500">{m.duration}</div>
                  </div>
                </div>
              ))}
            </div>

            {rx.testsRecommended?.length > 0 && (
              <div className="text-xs text-slate-700">
                <strong>Investigations Advised:</strong> {rx.testsRecommended.join(", ")}
              </div>
            )}

            <div className="text-xs text-slate-700 border-t pt-3 flex flex-wrap justify-between gap-2">
              <span><strong>Advice:</strong> {rx.advice}</span>
              <strong>Follow-Up: After {rx.followUpDays} Days</strong>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}