"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { QRCodeSVG } from "qrcode.react";
import { db } from "@/lib/firebase/client";
import { useChamberAuth } from "@/context/AuthContext";
import {
  Appointment,
  DOSAGE_CHIPS,
  DURATION_CHIPS,
  INITIAL_FAVORITE_MEDICINES,
  MEAL_CHIPS,
  MedicineItem,
  Prescription,
  QUICK_COMPLAINTS,
  QUICK_TESTS,
  getTodayBD,
  toWhatsAppBD,
} from "@/lib/types";
import {
  FileCheck2,
  History,
  Lock,
  MessageCircle,
  PhoneCall,
  Plus,
  Printer,
  Settings,
  Trash2,
  X,
} from "lucide-react";

export default function DoctorMonitorWorkspace() {
  const { role, chamber, loading: authLoading } = useChamberAuth();
  const [today, setToday] = useState("");
  const [origin, setOrigin] = useState("");
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const [pastHistory, setPastHistory] = useState<Prescription[]>([]);
  const [savedRxId, setSavedRxId] = useState<string | null>(null);

  // 1-Click e-Prescription State
  const [diagnosis, setDiagnosis] = useState("");
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [medicines, setMedicines] = useState<MedicineItem[]>([]);
  const [selectedTests, setSelectedTests] = useState<string[]>([]);
  const [advice, setAdvice] = useState(
    "Avoid excess salt and oily food. Walk 30 minutes daily. Take prescribed medicines regularly."
  );
  const [followUpDays, setFollowUpDays] = useState(14);
  const [saving, setSaving] = useState(false);

  // Chamber & Staff Settings Modal State
  const [showSettings, setShowSettings] = useState(false);
  const [editDoctorName, setEditDoctorName] = useState("");
  const [editQuals, setEditQuals] = useState("");
  const [editChamberName, setEditChamberName] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editHours, setEditHours] = useState("");
  const [editNewFee, setEditNewFee] = useState(1000);
  const [editFollowFee, setEditFollowFee] = useState(600);
  const [editStaffEmails, setEditStaffEmails] = useState("");
  const [newFavName, setNewFavName] = useState("");

  useEffect(() => {
    const currentDay = getTodayBD();
    setToday(currentDay);
    setOrigin(window.location.origin);

    if (role !== "doctor") return;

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

  async function openConsultation(appt: Appointment) {
    setSelectedAppt(appt);
    setSavedRxId(appt.prescriptionId || null);
    setDiagnosis(appt.vitals.chiefComplaint || "");
    setClinicalNotes("");
    setMedicines([]);
    setSelectedTests([]);

    if (appt.id && appt.status === "waiting") {
      await updateDoc(doc(db, "appointments", appt.id), { status: "in_room" });
    }

    const q = query(
      collection(db, "prescriptions"),
      where("patientPhone", "==", appt.patientPhone)
    );
    const snap = await getDocs(q);
    const history = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Prescription) }));
    history.sort((a, b) => b.createdAt - a.createdAt);
    setPastHistory(history);

    // If re-opening a completed Rx from today, prefill from latest
    if (appt.prescriptionId) {
      const existing = history.find((h) => h.id === appt.prescriptionId);
      if (existing) {
        setDiagnosis(existing.diagnosis);
        setClinicalNotes(existing.clinicalNotes || "");
        setMedicines(existing.medicines);
        setSelectedTests(existing.testsRecommended || []);
        setAdvice(existing.advice);
        setFollowUpDays(existing.followUpDays);
      }
    }
  }

  // 1-Click Call Next Patient
  async function callNextPatient() {
    const next =
      appointments.find((a) => a.status === "waiting") ||
      appointments.find((a) => a.status === "en_route");
    if (next) {
      await openConsultation(next);
    }
  }

  // 1-Click Repeat Previous Prescription Medicines
  function repeatLastPrescription(prev: Prescription) {
    setDiagnosis(prev.diagnosis);
    setMedicines(prev.medicines.map((m) => ({ ...m })));
    setSelectedTests(prev.testsRecommended || []);
  }

  function toggleTestChip(testName: string) {
    setSelectedTests((prev) =>
      prev.includes(testName) ? prev.filter((t) => t !== testName) : [...prev, testName]
    );
  }

  function addMedicineChip(med: MedicineItem) {
    setMedicines((prev) => [...prev, { ...med }]);
  }

  function updateMed(idx: number, field: keyof MedicineItem, val: string) {
    setMedicines((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m)));
  }

  async function saveAndCompleteRx(shouldPrint = false) {
    if (!selectedAppt?.id || !chamber) return;
    setSaving(true);
    try {
      const activeDay = today || getTodayBD();
      const payload: Prescription = {
        appointmentId: selectedAppt.id,
        chamberId: "primary",
        date: activeDay,
        serialNo: selectedAppt.serialNo,
        doctorName: chamber.doctorName,
        doctorQualifications: chamber.qualifications,
        bmdcRegNo: chamber.bmdcRegNo,
        chamberName: chamber.chamberName,
        chamberAddress: chamber.address,
        patientName: selectedAppt.patientName,
        patientPhone: selectedAppt.patientPhone,
        accessPin: selectedAppt.accessPin,
        age: selectedAppt.age,
        gender: selectedAppt.gender,
        vitalsSummary: `BP ${selectedAppt.vitals.bp} | Pulse ${selectedAppt.vitals.pulse} | Wt ${selectedAppt.vitals.weight}`,
        diagnosis,
        clinicalNotes,
        medicines,
        testsRecommended: selectedTests,
        advice,
        followUpDays,
        createdAt: Date.now(),
      };

      const docRef = await addDoc(collection(db, "prescriptions"), payload);
      await updateDoc(doc(db, "appointments", selectedAppt.id), {
        status: "completed",
        prescriptionId: docRef.id,
      });
      setSavedRxId(docRef.id);
      if (shouldPrint) {
        setTimeout(() => window.print(), 150);
      }
    } finally {
      setSaving(false);
    }
  }

  function openSettingsModal() {
    if (!chamber) return;
    setEditDoctorName(chamber.doctorName);
    setEditQuals(chamber.qualifications);
    setEditChamberName(chamber.chamberName);
    setEditAddress(chamber.address);
    setEditHours(chamber.visitingHours);
    setEditNewFee(chamber.fees.new);
    setEditFollowFee(chamber.fees.follow_up);
    setEditStaffEmails((chamber.staffEmails || []).join(", "));
    setShowSettings(true);
  }

  async function saveChamberSettings(e: React.FormEvent) {
    e.preventDefault();
    await updateDoc(doc(db, "chambers", "primary"), {
      doctorName: editDoctorName.trim(),
      qualifications: editQuals.trim(),
      chamberName: editChamberName.trim(),
      address: editAddress.trim(),
      visitingHours: editHours.trim(),
      "fees.new": Number(editNewFee) || 1000,
      "fees.follow_up": Number(editFollowFee) || 600,
      staffEmails: editStaffEmails
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
    });
    setShowSettings(false);
  }

  async function addCustomFavoriteMedicine() {
    if (!chamber || !newFavName.trim()) return;
    const current = chamber.favoriteMedicines || INITIAL_FAVORITE_MEDICINES;
    await updateDoc(doc(db, "chambers", "primary"), {
      favoriteMedicines: [
        ...current,
        { name: newFavName.trim(), dosage: "1 + 0 + 1", instruction: "After Meal", duration: "14 Days" },
      ],
    });
    setNewFavName("");
  }

  if (authLoading) {
    return <div className="p-16 text-center text-sm text-slate-500">Loading Doctor Monitor...</div>;
  }

  if (role !== "doctor") {
    return (
      <main className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-lg space-y-4">
          <Lock className="w-10 h-10 text-emerald-700 mx-auto" />
          <h1 className="text-xl font-extrabold">Physician Privacy Lock</h1>
          <p className="text-xs text-slate-500">
            Clinical notes, prescription issuance, and revenue settings are restricted strictly to the chamber's Physician owner.
          </p>
          <Link
            href="/login"
            className="inline-block bg-emerald-600 text-white font-bold px-5 py-2.5 rounded-xl text-sm"
          >
            Physician Sign In →
          </Link>
        </div>
      </main>
    );
  }

  const favorites = chamber?.favoriteMedicines?.length
    ? chamber.favoriteMedicines
    : INITIAL_FAVORITE_MEDICINES;
  const totalRevenue = appointments
    .filter((a) => a.status !== "cancelled")
    .reduce((s, a) => s + a.feeAmount, 0);

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Top Physician Command Bar */}
      <div className="print:hidden bg-slate-900 text-white p-6 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-emerald-400 text-xs font-extrabold uppercase tracking-wider">
            Today-Only Clinical Monitor • {today}
          </span>
          <h1 className="text-2xl font-extrabold mt-0.5">{chamber?.doctorName}</h1>
          <p className="text-xs text-slate-400">
            {appointments.filter((a) => a.status === "waiting").length} Waiting at Chamber •{" "}
            {appointments.filter((a) => a.status === "completed").length} Completed Today
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-white/10 px-4 py-2 rounded-2xl text-right">
            <div className="text-[11px] text-slate-300">Today's Collection</div>
            <div className="text-lg font-extrabold text-emerald-400">
              BDT {totalRevenue.toLocaleString()}
            </div>
          </div>
          <button
            onClick={openSettingsModal}
            className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold px-4 py-3 rounded-2xl transition"
          >
            <Settings className="w-4 h-4" /> Clinic & Staff Settings
          </button>
          <button
            onClick={callNextPatient}
            className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-extrabold px-5 py-3 rounded-2xl text-sm transition shadow-lg"
          >
            <PhoneCall className="w-4 h-4" /> 1-Click Call Next Patient
          </button>
        </div>
      </div>

      {/* Clutter-Free Today-Only Patient Table */}
      <div className="print:hidden bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-100/80 text-slate-600 text-xs uppercase border-b border-slate-200">
              <th className="py-3.5 px-5">Serial & Status</th>
              <th className="py-3.5 px-5">Patient</th>
              <th className="py-3.5 px-5">Vitals & Chief Complaint</th>
              <th className="py-3.5 px-5 text-right">1-Click Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {appointments.length === 0 ? (
              <tr>
                <td colSpan={4} className="p-14 text-center text-slate-500">
                  No patients booked for today ({today}) yet. Walk-ins from Front Desk and online serials appear here in real time.
                </td>
              </tr>
            ) : (
              appointments.map((a) => (
                <tr
                  key={a.id}
                  className={a.status === "in_room" ? "bg-emerald-50/80" : "hover:bg-slate-50"}
                >
                  <td className="py-4 px-5 font-extrabold">
                    <span className="text-base mr-2">#{String(a.serialNo).padStart(2, "0")}</span>
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full font-bold capitalize ${a.status === "in_room"
                          ? "bg-emerald-600 text-white"
                          : a.status === "waiting"
                            ? "bg-amber-100 text-amber-900"
                            : a.status === "completed"
                              ? "bg-slate-200 text-slate-700"
                              : "bg-blue-100 text-blue-800"
                        }`}
                    >
                      {a.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="py-4 px-5">
                    <div className="font-bold text-slate-900">
                      {a.patientName}, {a.age}{a.gender}
                    </div>
                    <div className="text-xs text-slate-500 capitalize">
                      {a.visitType.replace("_", "-")} • {a.patientPhone}
                    </div>
                  </td>
                  <td className="py-4 px-5">
                    <div className="font-semibold text-slate-800">{a.vitals.chiefComplaint}</div>
                    <div className="text-xs text-slate-500">
                      BP: {a.vitals.bp} • Pulse: {a.vitals.pulse} • Temp: {a.vitals.temp} • Wt: {a.vitals.weight}
                    </div>
                  </td>
                  <td className="py-4 px-5 text-right">
                    <button
                      onClick={() => openConsultation(a)}
                      className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-emerald-700 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl transition"
                    >
                      <FileCheck2 className="w-4 h-4" />
                      {a.status === "completed" ? "Re-Open / Print Rx" : "1-Click Prescribe"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* 1-Click e-Prescription Drawer & Printable QR Letterhead */}
      {selectedAppt && chamber && (
        <div className="fixed inset-0 z-50 bg-black/60 flex justify-end print:static print:bg-white">
          <div className="bg-white w-full max-w-5xl h-full overflow-y-auto p-6 md:p-8 space-y-5 print:max-w-none print:p-2 print:overflow-visible">
            {/* Official Prescription Letterhead */}
            <div className="flex items-start justify-between border-b-2 border-emerald-900 pb-4 gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-emerald-950">{chamber.doctorName}</h2>
                <p className="text-xs font-bold text-slate-700">{chamber.qualifications}</p>
                <p className="text-xs text-slate-600">
                  {chamber.specialty} • BMDC Reg No: {chamber.bmdcRegNo}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {chamber.chamberName} — {chamber.address} • Tel: {chamber.phone}
                </p>
              </div>

              <div className="flex items-center gap-3">
                {savedRxId && origin && (
                  <div className="text-center">
                    <QRCodeSVG value={`${origin}/verify?rx=${savedRxId}`} size={64} />
                    <span className="text-[9px] font-bold text-emerald-800 block mt-0.5">
                      QR VERIFIED
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-2 print:hidden">
                  {savedRxId && (
                    <a
                      href={`https://wa.me/${toWhatsAppBD(
                        selectedAppt.patientPhone
                      )}?text=${encodeURIComponent(
                        `Digital Prescription from ${chamber.doctorName}: Verify & view at ${origin}/verify?rx=${savedRxId} (Patient Portal PIN: ${selectedAppt.accessPin})`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-bold px-3 py-2 rounded-xl"
                    >
                      <MessageCircle className="w-4 h-4" /> WhatsApp Rx
                    </a>
                  )}
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-3 py-2 rounded-xl"
                  >
                    <Printer className="w-4 h-4" /> Print
                  </button>
                  <button
                    onClick={() => setSelectedAppt(null)}
                    className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Patient Strip */}
            <div className="bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200 flex flex-wrap justify-between text-xs gap-2">
              <div>
                <strong>Patient:</strong> {selectedAppt.patientName} ({selectedAppt.age}
                {selectedAppt.gender})
              </div>
              <div>
                <strong>Serial:</strong> #{String(selectedAppt.serialNo).padStart(2, "0")}
              </div>
              <div>
                <strong>Vitals:</strong> BP {selectedAppt.vitals.bp} | Pulse {selectedAppt.vitals.pulse} | Wt{" "}
                {selectedAppt.vitals.weight}
              </div>
              <div>
                <strong>Date:</strong> {today}
              </div>
            </div>

            {/* Longitudinal History + 1-Click Repeat Last Rx */}
            {pastHistory.length > 0 && (
              <div className="print:hidden bg-amber-50 border border-amber-200 rounded-2xl p-3.5 space-y-2">
                <div className="text-xs font-extrabold text-amber-900 flex items-center gap-1.5">
                  <History className="w-4 h-4" /> Longitudinal Patient History ({pastHistory.length} Past Visits)
                </div>
                <div className="space-y-1.5">
                  {pastHistory.slice(0, 3).map((h) => (
                    <div
                      key={h.id}
                      className="text-xs bg-white p-2.5 rounded-xl border border-amber-100 flex items-center justify-between gap-2"
                    >
                      <div>
                        <strong>{h.date}:</strong> {h.diagnosis} —{" "}
                        {h.medicines.map((m) => m.name).join(", ")}
                      </div>
                      <button
                        type="button"
                        onClick={() => repeatLastPrescription(h)}
                        className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-2.5 py-1 rounded-lg shrink-0"
                      >
                        1-Click Copy Rx
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Two-Column Prescription Layout */}
            <div className="grid md:grid-cols-12 gap-6">
              {/* Left Column: 1-Click Diagnosis & Lab Test Chips */}
              <div className="md:col-span-4 space-y-4 md:border-r md:pr-5 border-slate-200">
                <div>
                  <label className="text-xs font-extrabold uppercase text-slate-600">
                    Diagnosis / Complaints
                  </label>
                  <div className="print:hidden flex flex-wrap gap-1 mt-1.5 mb-2">
                    {QUICK_COMPLAINTS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setDiagnosis((d) => (d ? `${d}, ${c}` : c))}
                        className="text-[11px] bg-slate-100 hover:bg-emerald-100 text-slate-700 px-2 py-0.5 rounded-md font-semibold"
                      >
                        + {c}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    className="w-full p-2.5 border rounded-xl text-sm font-medium"
                  />
                </div>

                <div className="print:hidden">
                  <label className="text-xs font-extrabold uppercase text-slate-600">
                    Private Clinical Notes (Hidden on Print)
                  </label>
                  <textarea
                    rows={2}
                    value={clinicalNotes}
                    onChange={(e) => setClinicalNotes(e.target.value)}
                    placeholder="Internal observations..."
                    className="w-full mt-1 p-2.5 border rounded-xl text-xs"
                  />
                </div>

                <div>
                  <label className="text-xs font-extrabold uppercase text-slate-600">
                    Investigations Advised
                  </label>
                  <div className="print:hidden flex flex-wrap gap-1 mt-1.5">
                    {QUICK_TESTS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => toggleTestChip(t)}
                        className={`text-[11px] px-2 py-1 rounded-lg font-bold border transition ${selectedTests.includes(t)
                            ? "bg-emerald-700 text-white border-emerald-700"
                            : "bg-slate-50 text-slate-700 border-slate-200"
                          }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  {selectedTests.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs font-semibold text-slate-800 list-disc list-inside">
                      {selectedTests.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Right Column: 1-Click Medicine Favorites & Dosage Chips */}
              <div className="md:col-span-8 space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-2xl font-serif font-extrabold text-emerald-950">Rx</span>
                    <button
                      type="button"
                      onClick={() =>
                        addMedicineChip({
                          name: "",
                          dosage: "1 + 0 + 1",
                          instruction: "After Meal",
                          duration: "7 Days",
                        })
                      }
                      className="print:hidden inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 hover:underline"
                    >
                      <Plus className="w-3.5 h-3.5" /> Blank Medicine
                    </button>
                  </div>

                  {/* 1-Click Favorite Medicine Bar */}
                  <div className="print:hidden flex flex-wrap gap-1.5 bg-emerald-50/70 p-2.5 rounded-xl border border-emerald-100">
                    {favorites.map((fav, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => addMedicineChip(fav)}
                        className="text-xs bg-white hover:bg-emerald-600 hover:text-white text-emerald-950 border border-emerald-200 px-2.5 py-1 rounded-lg font-bold transition shadow-2xs"
                      >
                        + {fav.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Prescribed Medicines List */}
                <div className="space-y-3">
                  {medicines.length === 0 && (
                    <div className="print:hidden text-xs text-slate-400 py-4 text-center border border-dashed rounded-xl">
                      Tap any favorite medicine chip above to add in 1 click.
                    </div>
                  )}
                  {medicines.map((m, idx) => (
                    <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50/40 space-y-2">
                      <div className="grid grid-cols-12 gap-2 items-center">
                        <input
                          value={m.name}
                          onChange={(e) => updateMed(idx, "name", e.target.value)}
                          placeholder="Tab. Brand 10mg"
                          className="col-span-5 px-2.5 py-1.5 border rounded-lg text-sm font-bold bg-white"
                        />
                        <input
                          value={m.dosage}
                          onChange={(e) => updateMed(idx, "dosage", e.target.value)}
                          className="col-span-3 px-2 py-1.5 border rounded-lg text-xs text-center font-extrabold bg-white"
                        />
                        <input
                          value={m.duration}
                          onChange={(e) => updateMed(idx, "duration", e.target.value)}
                          className="col-span-3 px-2 py-1.5 border rounded-lg text-xs text-center font-semibold bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => setMedicines((prev) => prev.filter((_, i) => i !== idx))}
                          className="col-span-1 text-rose-500 hover:text-rose-700 flex justify-center print:hidden"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* 1-Click Quick Dosage / Meal / Duration Chips */}
                      <div className="print:hidden flex flex-wrap gap-1 items-center">
                        {DOSAGE_CHIPS.map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => updateMed(idx, "dosage", d)}
                            className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${m.dosage === d ? "bg-slate-900 text-white" : "bg-slate-200/70 text-slate-700"
                              }`}
                          >
                            {d}
                          </button>
                        ))}
                        <span className="text-slate-300 mx-0.5">|</span>
                        {MEAL_CHIPS.map((meal) => (
                          <button
                            key={meal}
                            type="button"
                            onClick={() => updateMed(idx, "instruction", meal)}
                            className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${m.instruction === meal
                                ? "bg-emerald-700 text-white"
                                : "bg-slate-200/70 text-slate-700"
                              }`}
                          >
                            {meal}
                          </button>
                        ))}
                        <span className="text-slate-300 mx-0.5">|</span>
                        {DURATION_CHIPS.map((dur) => (
                          <button
                            key={dur}
                            type="button"
                            onClick={() => updateMed(idx, "duration", dur)}
                            className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${m.duration === dur ? "bg-slate-900 text-white" : "bg-slate-200/70 text-slate-700"
                              }`}
                          >
                            {dur}
                          </button>
                        ))}
                      </div>
                      <div className="text-xs text-slate-600 font-medium">
                        Instruction: {m.instruction}
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="text-xs font-extrabold uppercase text-slate-600">
                    Advice & Lifestyle Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={advice}
                    onChange={(e) => setAdvice(e.target.value)}
                    className="w-full mt-1 p-2.5 border rounded-xl text-xs"
                  />
                </div>

                {/* 1-Click Follow-Up Chips & Issue Buttons */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-200">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold">Follow-Up:</span>
                    {[7, 14, 30, 60, 90].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setFollowUpDays(d)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold print:hidden ${followUpDays === d ? "bg-slate-900 text-white" : "bg-slate-100"
                          }`}
                      >
                        {d}d
                      </button>
                    ))}
                    <span className="hidden print:inline text-xs font-bold">After {followUpDays} Days</span>
                  </div>

                  <div className="print:hidden flex items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => saveAndCompleteRx(false)}
                      className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2.5 rounded-xl text-xs"
                    >
                      {saving ? "Saving..." : "Save Digital Rx"}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => saveAndCompleteRx(true)}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-5 py-2.5 rounded-xl text-xs shadow-md"
                    >
                      Save & 1-Click Print QR Rx
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Chamber, Fee, Staff & Favorite Medicines Settings Modal */}
      {showSettings && chamber && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={saveChamberSettings}
            className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 md:p-8 space-y-4"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-extrabold">Chamber Letterhead, Fees & Staff Access</h2>
              <button type="button" onClick={() => setShowSettings(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold">Doctor Name</label>
                <input
                  value={editDoctorName}
                  onChange={(e) => setEditDoctorName(e.target.value)}
                  className="w-full mt-1 px-3 py-2 border rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="font-bold">Chamber Name</label>
                <input
                  value={editChamberName}
                  onChange={(e) => setEditChamberName(e.target.value)}
                  className="w-full mt-1 px-3 py-2 border rounded-xl text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold">Qualifications</label>
                <input
                  value={editQuals}
                  onChange={(e) => setEditQuals(e.target.value)}
                  className="w-full mt-1 px-3 py-2 border rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="font-bold">Address</label>
                <input
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="w-full mt-1 px-3 py-2 border rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="font-bold">Visiting Hours</label>
                <input
                  value={editHours}
                  onChange={(e) => setEditHours(e.target.value)}
                  className="w-full mt-1 px-3 py-2 border rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="font-bold">New Visit Fee (BDT)</label>
                <input
                  type="number"
                  value={editNewFee}
                  onChange={(e) => setEditNewFee(Number(e.target.value))}
                  className="w-full mt-1 px-3 py-2 border rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="font-bold">Follow-Up Fee (BDT)</label>
                <input
                  type="number"
                  value={editFollowFee}
                  onChange={(e) => setEditFollowFee(Number(e.target.value))}
                  className="w-full mt-1 px-3 py-2 border rounded-xl text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold">Authorized Front-Desk Staff Emails (comma-separated)</label>
                <input
                  value={editStaffEmails}
                  onChange={(e) => setEditStaffEmails(e.target.value)}
                  placeholder="desk@clinic.com, receptionist@gmail.com"
                  className="w-full mt-1 px-3 py-2 border rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="border-t pt-3 space-y-2">
              <label className="text-xs font-bold block">Add New 1-Click Favorite Medicine</label>
              <div className="flex gap-2">
                <input
                  value={newFavName}
                  onChange={(e) => setNewFavName(e.target.value)}
                  placeholder="e.g. Tab. Monas 10mg"
                  className="flex-1 px-3 py-2 border rounded-xl text-sm"
                />
                <button
                  type="button"
                  onClick={addCustomFavoriteMedicine}
                  className="bg-slate-900 text-white text-xs font-bold px-4 rounded-xl"
                >
                  + Add Chip
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-6 py-2.5 rounded-xl text-sm"
              >
                Save Chamber Settings
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}