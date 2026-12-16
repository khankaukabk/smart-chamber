"use client";

import { useCallback, useEffect, useState } from "react";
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
import { toast } from "sonner";
import { db } from "@/lib/firebase/client";
import { useChamberAuth } from "@/context/AuthContext";
import {
  Appointment,
  CLINICAL_PROTOCOLS,
  ClinicalProtocol,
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
  History,
  MessageCircle,
  PhoneCall,
  Plus,
  Printer,
  SlidersHorizontal,
  Trash2,
  Tv,
  X,
} from "lucide-react";

export default function DoctorGlassWorkspace() {
  const { chamber } = useChamberAuth();
  const [today, setToday] = useState("");
  const [origin, setOrigin] = useState("");
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const [pastHistory, setPastHistory] = useState<Prescription[]>([]);
  const [savedRxId, setSavedRxId] = useState<string | null>(null);

  const [diagnosis, setDiagnosis] = useState("");
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [medicines, setMedicines] = useState<MedicineItem[]>([]);
  const [selectedTests, setSelectedTests] = useState<string[]>([]);
  const [advice, setAdvice] = useState(
    "Avoid excess salt and oily food. Walk 30 minutes daily. Take prescribed medicines regularly."
  );
  const [followUpDays, setFollowUpDays] = useState(14);
  const [saving, setSaving] = useState(false);

  const [showSettings, setShowSettings] = useState(false);
  const [editDoctorName, setEditDoctorName] = useState("");
  const [editQuals, setEditQuals] = useState("");
  const [editChamberName, setEditChamberName] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editHours, setEditHours] = useState("");
  const [editNewFee, setEditNewFee] = useState(1000);
  const [editFollowFee, setEditFollowFee] = useState(600);
  const [newFavName, setNewFavName] = useState("");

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

  const openConsultation = useCallback(async (appt: Appointment) => {
    setSelectedAppt(appt);
    setSavedRxId(appt.prescriptionId || null);
    setDiagnosis(appt.vitals.chiefComplaint || "");
    setClinicalNotes("");
    setMedicines([]);
    setSelectedTests([]);

    if (appt.id && (appt.status === "waiting" || appt.status === "en_route")) {
      await updateDoc(doc(db, "appointments", appt.id), { status: "in_room" });
      toast.info(`Calling Serial #${String(appt.serialNo).padStart(2, "0")} — ${appt.patientName}`);
    }

    const q = query(
      collection(db, "prescriptions"),
      where("patientPhone", "==", appt.patientPhone)
    );
    const snap = await getDocs(q);
    const history = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Prescription) }));
    history.sort((a, b) => b.createdAt - a.createdAt);
    setPastHistory(history);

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
  }, []);

  const callNextPatient = useCallback(async () => {
    const next =
      appointments.find((a) => a.status === "waiting") ||
      appointments.find((a) => a.status === "en_route");
    if (next) {
      await openConsultation(next);
    } else {
      toast("No waiting patients in queue.");
    }
  }, [appointments, openConsultation]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        callNextPatient();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [callNextPatient]);

  function applyProtocolBundle(proto: ClinicalProtocol) {
    setDiagnosis(proto.diagnosis);
    setMedicines(proto.medicines.map((m) => ({ ...m })));
    setSelectedTests([...proto.tests]);
    setAdvice(proto.advice);
    setFollowUpDays(proto.followUpDays);
    toast.success(`Loaded ${proto.label}`);
  }

  function repeatLastPrescription(prev: Prescription) {
    setDiagnosis(prev.diagnosis);
    setMedicines(prev.medicines.map((m) => ({ ...m })));
    setSelectedTests(prev.testsRecommended || []);
    toast.success("Copied previous prescription");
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
        vitalsSummary: `BP ${selectedAppt.vitals.bp} · Pulse ${selectedAppt.vitals.pulse} · Wt ${selectedAppt.vitals.weight}`,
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
      toast.success("Prescription issued to patient records");
      if (shouldPrint) {
        setTimeout(() => window.print(), 180);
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
    });
    toast.success("Settings saved");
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
    toast.success(`Added ${newFavName.trim()}`);
    setNewFavName("");
  }

  const favorites = chamber?.favoriteMedicines?.length
    ? chamber.favoriteMedicines
    : INITIAL_FAVORITE_MEDICINES;

  const validAppts = appointments.filter((a) => a.status !== "cancelled");
  const totalRevenue = validAppts.reduce((s, a) => s + a.feeAmount, 0);
  const completedCount = validAppts.filter((a) => a.status === "completed").length;
  const digitalRevenue = validAppts
    .filter((a) => a.paymentMethod !== "Cash")
    .reduce((s, a) => s + a.feeAmount, 0);
  const completionPct = validAppts.length
    ? Math.round((completedCount / validAppts.length) * 100)
    : 0;

  const statusBadge = (status: Appointment["status"]) => (
    <span
      className={`text-[11.5px] px-2.5 py-0.5 rounded-full font-medium capitalize ${status === "in_room"
          ? "bg-[#0071e3] text-white"
          : status === "waiting"
            ? "bg-[#ff9f0a]/15 text-[#995c00]"
            : status === "completed"
              ? "bg-black/[0.06] text-[#6e6e73]"
              : "bg-[#34c759]/15 text-[#1e7e34]"
        }`}
    >
      {status.replace("_", " ")}
    </span>
  );

  return (
    <main className="max-w-6xl mx-auto px-3.5 sm:px-4 pt-5 sm:pt-8 pb-6 space-y-5">
      {/* Physician Glass Command Sheet */}
      <div className="print:hidden liquid-glass rounded-[24px] sm:rounded-[28px] p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 text-[12px] text-[#6e6e73] font-medium tabular">
            <span>Today's Active Patients · {today}</span>
            <span className="hidden sm:inline px-2 py-0.5 rounded-md bg-black/[0.05] text-[#515154]">⌥ + N</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#1d1d1f] mt-0.5">{chamber?.doctorName}</h1>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <button
            onClick={callNextPatient}
            className="col-span-2 sm:order-3 apple-btn-primary inline-flex items-center justify-center gap-2 font-semibold px-5 py-3 sm:py-2.5 rounded-full text-[14px] sm:text-[13.5px] cursor-pointer"
          >
            <PhoneCall className="w-4 h-4" /> Call Next Patient
          </button>
          <Link
            href="/tv"
            target="_blank"
            className="inline-flex items-center justify-center gap-1.5 bg-white/75 hover:bg-white border border-white text-[#1d1d1f] text-[12.5px] sm:text-[13px] font-medium px-3.5 py-2.5 rounded-full transition"
          >
            <Tv className="w-4 h-4 text-[#0071e3]" /> Lounge TV
          </Link>
          <button
            onClick={openSettingsModal}
            className="inline-flex items-center justify-center gap-1.5 bg-white/75 hover:bg-white border border-white text-[#1d1d1f] text-[12.5px] sm:text-[13px] font-medium px-3.5 py-2.5 rounded-full transition cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#515154]" /> Settings
          </button>
        </div>
      </div>

      {/* Telemetry Glass Cards */}
      <div className="print:hidden grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="col-span-2 sm:col-span-1 liquid-glass rounded-[22px] p-4 sm:p-5 space-y-2">
          <div className="flex justify-between text-[12px] font-medium text-[#6e6e73]">
            <span>Consultations</span>
            <span className="text-[#0071e3] tabular">{completionPct}%</span>
          </div>
          <div className="text-2xl font-semibold text-[#1d1d1f] tabular">
            {completedCount} <span className="text-[14px] font-normal text-[#6e6e73]">of {validAppts.length}</span>
          </div>
          <div className="w-full h-1.5 bg-black/[0.06] rounded-full overflow-hidden">
            <div className="h-full bg-[#0071e3] transition-all" style={{ width: `${completionPct}%` }} />
          </div>
        </div>

        <div className="liquid-glass rounded-[22px] p-4 sm:p-5 space-y-1">
          <div className="text-[12px] font-medium text-[#6e6e73]">Collection</div>
          <div className="text-xl sm:text-2xl font-semibold text-[#1d1d1f] tabular">৳{totalRevenue.toLocaleString()}</div>
          <div className="text-[11.5px] text-[#0071e3] font-medium tabular">
            Digital: ৳{digitalRevenue.toLocaleString()}
          </div>
        </div>

        <div className="liquid-glass rounded-[22px] p-4 sm:p-5 space-y-1">
          <div className="text-[12px] font-medium text-[#6e6e73]">Visit Mix</div>
          <div className="text-xl sm:text-2xl font-semibold text-[#1d1d1f] tabular">
            {validAppts.filter((a) => a.visitType === "new").length} New
          </div>
          <div className="text-[11.5px] text-[#6e6e73] tabular">
            {validAppts.filter((a) => a.visitType === "follow_up").length} Follow ·{" "}
            {validAppts.filter((a) => a.visitType === "report").length} Report
          </div>
        </div>
      </div>

      {/* MOBILE PHONE VIEW: Tactile Apple Health Patient Cards (No Horizontal Table Scroll) */}
      <div className="print:hidden md:hidden space-y-3">
        {appointments.length === 0 ? (
          <div className="liquid-glass rounded-[24px] p-10 text-center text-[#6e6e73] text-[13.5px]">
            No patients in today's queue ({today}).
          </div>
        ) : (
          appointments.map((a) => (
            <div
              key={a.id}
              className={`liquid-glass rounded-[24px] p-4 space-y-3 ${a.status === "in_room" ? "ring-2 ring-[#0071e3]/40" : ""
                }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-lg font-semibold tabular text-[#1d1d1f]">
                  #{String(a.serialNo).padStart(2, "0")}
                </span>
                {statusBadge(a.status)}
              </div>

              <div>
                <div className="font-semibold text-[15.5px] text-[#1d1d1f]">
                  {a.patientName}, {a.age}{a.gender}
                </div>
                <div className="text-[12.5px] text-[#6e6e73] capitalize tabular">
                  {a.visitType.replace("_", "-")} · {a.patientPhone}
                </div>
              </div>

              <div className="rounded-2xl bg-white/60 border border-white p-3 text-[12.5px] space-y-0.5">
                <div className="font-medium text-[#1d1d1f]">{a.vitals.chiefComplaint}</div>
                <div className="text-[#6e6e73] tabular">
                  BP {a.vitals.bp} · Pulse {a.vitals.pulse} · Wt {a.vitals.weight}
                </div>
              </div>

              <button
                onClick={() => openConsultation(a)}
                className={`w-full py-2.5 rounded-full text-[13.5px] font-semibold transition ${a.status === "completed"
                    ? "bg-black/[0.06] text-[#1d1d1f]"
                    : "apple-btn-primary"
                  }`}
              >
                {a.status === "completed" ? "View / Print Prescription" : "Open 1-Tap Prescription"}
              </button>
            </div>
          ))
        )}
      </div>

      {/* DESKTOP / TABLET VIEW: Clean 4-Column Clinical Table */}
      <div className="print:hidden hidden md:block liquid-glass rounded-[28px] overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-black/[0.06] text-[#6e6e73] text-[12px] font-medium">
              <th className="py-3.5 px-6 font-medium">Serial</th>
              <th className="py-3.5 px-6 font-medium">Patient</th>
              <th className="py-3.5 px-6 font-medium">Vitals & Reason</th>
              <th className="py-3.5 px-6 text-right font-medium">Consultation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.05] text-[14px]">
            {appointments.length === 0 ? (
              <tr>
                <td colSpan={4} className="p-16 text-center text-[#6e6e73] text-[13.5px]">
                  No patients in today's queue ({today}).
                </td>
              </tr>
            ) : (
              appointments.map((a) => (
                <tr
                  key={a.id}
                  className={a.status === "in_room" ? "bg-[#0071e3]/[0.06]" : "hover:bg-white/45 transition"}
                >
                  <td className="py-4 px-6 font-semibold tabular">
                    <span className="text-[15px] mr-2.5">#{String(a.serialNo).padStart(2, "0")}</span>
                    {statusBadge(a.status)}
                  </td>
                  <td className="py-4 px-6">
                    <div className="font-semibold text-[#1d1d1f]">
                      {a.patientName}, {a.age}{a.gender}
                    </div>
                    <div className="text-[12px] text-[#6e6e73] capitalize tabular">
                      {a.visitType.replace("_", "-")} · {a.patientPhone}
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="font-medium text-[#1d1d1f]">{a.vitals.chiefComplaint}</div>
                    <div className="text-[12px] text-[#6e6e73] tabular">
                      BP {a.vitals.bp} · Pulse {a.vitals.pulse} · Temp {a.vitals.temp} · Wt {a.vitals.weight}
                    </div>
                  </td>
                  <td className="py-4 px-6 text-right">
                    <button
                      onClick={() => openConsultation(a)}
                      className={`px-4 py-2 rounded-full text-[12.5px] font-semibold transition cursor-pointer ${a.status === "completed"
                          ? "bg-black/[0.06] hover:bg-black/[0.1] text-[#1d1d1f]"
                          : "bg-[#1d1d1f] hover:bg-[#0071e3] text-white"
                        }`}
                    >
                      {a.status === "completed" ? "View Rx" : "Prescribe"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Responsive Full-Screen Mobile / Slide-Over Desktop Prescription Drawer */}
      {selectedAppt && chamber && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-md flex justify-end print:static print:bg-white print:backdrop-blur-none">
          <div className="bg-white/95 backdrop-blur-2xl w-full max-w-5xl h-full overflow-y-auto p-4 sm:p-7 md:p-9 pb-28 sm:pb-10 space-y-5 shadow-2xl border-l border-white print:max-w-none print:p-2 print:shadow-none print:overflow-visible">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between border-b border-black/15 pb-4 gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-xl sm:text-2xl font-semibold text-[#1d1d1f]">{chamber.doctorName}</h2>
                  <p className="text-[12.5px] sm:text-[13px] font-medium text-[#0071e3]">{chamber.qualifications}</p>
                  <p className="text-[12px] text-[#6e6e73]">
                    {chamber.specialty} · BMDC Reg. {chamber.bmdcRegNo}
                  </p>
                  <p className="text-[11.5px] text-[#6e6e73] mt-0.5">
                    {chamber.chamberName} — {chamber.address}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedAppt(null)}
                  className="sm:hidden p-2 rounded-full bg-black/[0.06] text-[#1d1d1f] shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2.5">
                {savedRxId && origin && (
                  <div className="text-center">
                    <QRCodeSVG value={`${origin}/verify?rx=${savedRxId}`} size={52} />
                  </div>
                )}
                <div className="flex items-center gap-2 print:hidden">
                  {savedRxId && (
                    <a
                      href={`https://wa.me/${toWhatsAppBD(
                        selectedAppt.patientPhone
                      )}?text=${encodeURIComponent(
                        `Digital Prescription from ${chamber.doctorName}: ${origin}/verify?rx=${savedRxId} (PIN: ${selectedAppt.accessPin})`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 bg-[#34c759]/15 text-[#1e7e34] text-[12px] font-semibold px-3 py-2 rounded-full"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                    </a>
                  )}
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 bg-black/[0.06] text-[#1d1d1f] text-[12px] font-medium px-3.5 py-2 rounded-full"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print
                  </button>
                  <button
                    onClick={() => setSelectedAppt(null)}
                    className="hidden sm:inline-flex p-2 rounded-full bg-black/[0.05] hover:bg-black/[0.1] text-[#515154]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* 1-Click Clinical Protocol Pills */}
            <div className="print:hidden rounded-2xl bg-[#0071e3]/[0.06] border border-[#0071e3]/15 p-3.5 space-y-2">
              <div className="text-[12px] font-medium text-[#0071e3]">
                1-Tap Clinical Protocols
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CLINICAL_PROTOCOLS.map((proto) => (
                  <button
                    key={proto.id}
                    type="button"
                    onClick={() => applyProtocolBundle(proto)}
                    className="bg-white hover:bg-[#0071e3] hover:text-white text-[#1d1d1f] border border-black/[0.08] px-3 py-1.5 rounded-full text-[12px] font-medium shadow-2xs transition cursor-pointer"
                  >
                    {proto.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-black/[0.03] px-3.5 py-2.5 grid grid-cols-2 sm:flex sm:flex-wrap justify-between text-[12px] text-[#515154] gap-2 tabular">
              <div><strong className="text-[#1d1d1f]">Patient:</strong> {selectedAppt.patientName} ({selectedAppt.age}{selectedAppt.gender})</div>
              <div><strong className="text-[#1d1d1f]">Serial:</strong> #{String(selectedAppt.serialNo).padStart(2, "0")}</div>
              <div className="col-span-2 sm:col-auto"><strong className="text-[#1d1d1f]">Vitals:</strong> BP {selectedAppt.vitals.bp} · Pulse {selectedAppt.vitals.pulse} · Wt {selectedAppt.vitals.weight}</div>
              <div><strong className="text-[#1d1d1f]">Date:</strong> {today}</div>
            </div>

            {pastHistory.length > 0 && (
              <div className="print:hidden rounded-2xl bg-black/[0.03] p-3.5 space-y-2">
                <div className="text-[12px] font-semibold text-[#515154] flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" /> Past Visits ({pastHistory.length})
                </div>
                {pastHistory.slice(0, 2).map((h) => (
                  <div
                    key={h.id}
                    className="text-[12px] bg-white p-2.5 rounded-xl border border-black/[0.06] flex items-center justify-between gap-2"
                  >
                    <div className="truncate">
                      <span className="font-semibold">{h.date}:</span> {h.diagnosis}
                    </div>
                    <button
                      type="button"
                      onClick={() => repeatLastPrescription(h)}
                      className="text-[#0071e3] font-semibold px-2.5 py-1 rounded-full bg-[#0071e3]/10 shrink-0"
                    >
                      Repeat
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid md:grid-cols-12 gap-6">
              <div className="md:col-span-4 space-y-4 md:border-r md:pr-5 border-black/[0.08]">
                <div>
                  <label className="text-[12px] font-semibold text-[#515154]">Diagnosis</label>
                  <div className="print:hidden flex flex-wrap gap-1.5 mt-1.5 mb-2">
                    {QUICK_COMPLAINTS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setDiagnosis((d) => (d ? `${d}, ${c}` : c))}
                        className="text-[11.5px] bg-black/[0.04] text-[#1d1d1f] px-2.5 py-1 rounded-full font-medium"
                      >
                        + {c}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    className="liquid-inset w-full p-2.5 rounded-xl"
                  />
                </div>

                <div className="print:hidden">
                  <label className="text-[12px] font-semibold text-[#515154]">Private Physician Notes</label>
                  <textarea
                    rows={2}
                    value={clinicalNotes}
                    onChange={(e) => setClinicalNotes(e.target.value)}
                    placeholder="Not shown on printed Rx"
                    className="liquid-inset w-full mt-1 p-2.5 rounded-xl"
                  />
                </div>

                <div>
                  <label className="text-[12px] font-semibold text-[#515154]">Investigations</label>
                  <div className="print:hidden flex flex-wrap gap-1.5 mt-1.5">
                    {QUICK_TESTS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => toggleTestChip(t)}
                        className={`text-[11.5px] px-2.5 py-1 rounded-full font-medium transition cursor-pointer ${selectedTests.includes(t)
                            ? "bg-[#1d1d1f] text-white"
                            : "bg-black/[0.04] text-[#515154]"
                          }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  {selectedTests.length > 0 && (
                    <ul className="mt-2.5 space-y-1 text-[12.5px] text-[#1d1d1f] list-disc list-inside">
                      {selectedTests.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="md:col-span-8 space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xl font-semibold text-[#1d1d1f]">Rx</span>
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
                      className="print:hidden inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#0071e3]"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Medication
                    </button>
                  </div>

                  <div className="print:hidden flex flex-wrap gap-1.5">
                    {favorites.map((fav, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => addMedicineChip(fav)}
                        className="text-[12px] bg-black/[0.04] active:bg-[#1d1d1f] active:text-white sm:hover:bg-[#1d1d1f] sm:hover:text-white text-[#1d1d1f] px-3 py-1.5 rounded-full font-medium transition cursor-pointer"
                      >
                        + {fav.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Responsive Medicine Cards: Stacked cleanly on Phone, 12-Col on Tablet/Desktop */}
                <div className="space-y-2.5">
                  {medicines.length === 0 && (
                    <div className="print:hidden text-[13px] text-[#6e6e73] py-6 text-center border border-dashed border-black/15 rounded-2xl">
                      Tap a clinical protocol or medication chip above.
                    </div>
                  )}
                  {medicines.map((m, idx) => (
                    <div key={idx} className="p-3.5 rounded-2xl bg-black/[0.025] border border-black/[0.06] space-y-2.5">
                      <div className="grid grid-cols-12 gap-2 items-center">
                        <input
                          value={m.name}
                          onChange={(e) => updateMed(idx, "name", e.target.value)}
                          placeholder="Medication & strength"
                          className="col-span-10 sm:col-span-5 px-3 py-2 sm:py-1.5 rounded-xl font-semibold bg-white border border-black/[0.08]"
                        />
                        <button
                          type="button"
                          onClick={() => setMedicines((prev) => prev.filter((_, i) => i !== idx))}
                          className="col-span-2 sm:hidden text-[#ff3b30] flex justify-center py-2 print:hidden"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <input
                          value={m.dosage}
                          onChange={(e) => updateMed(idx, "dosage", e.target.value)}
                          className="col-span-6 sm:col-span-3 px-2 py-2 sm:py-1.5 rounded-xl text-center font-semibold bg-white border border-black/[0.08] tabular"
                        />
                        <input
                          value={m.duration}
                          onChange={(e) => updateMed(idx, "duration", e.target.value)}
                          className="col-span-6 sm:col-span-3 px-2 py-2 sm:py-1.5 rounded-xl text-center font-medium bg-white border border-black/[0.08]"
                        />
                        <button
                          type="button"
                          onClick={() => setMedicines((prev) => prev.filter((_, i) => i !== idx))}
                          className="hidden sm:flex sm:col-span-1 text-[#ff3b30] justify-center print:hidden"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="print:hidden flex flex-wrap gap-1 items-center">
                        {DOSAGE_CHIPS.map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => updateMed(idx, "dosage", d)}
                            className={`text-[11px] px-2.5 py-1 rounded-full font-medium tabular ${m.dosage === d ? "bg-[#1d1d1f] text-white" : "bg-white text-[#515154]"
                              }`}
                          >
                            {d}
                          </button>
                        ))}
                        {MEAL_CHIPS.map((meal) => (
                          <button
                            key={meal}
                            type="button"
                            onClick={() => updateMed(idx, "instruction", meal)}
                            className={`text-[11px] px-2.5 py-1 rounded-full font-medium ${m.instruction === meal ? "bg-[#0071e3] text-white" : "bg-white text-[#515154]"
                              }`}
                          >
                            {meal}
                          </button>
                        ))}
                        {DURATION_CHIPS.map((dur) => (
                          <button
                            key={dur}
                            type="button"
                            onClick={() => updateMed(idx, "duration", dur)}
                            className={`text-[11px] px-2.5 py-1 rounded-full font-medium ${m.duration === dur ? "bg-[#1d1d1f] text-white" : "bg-white text-[#515154]"
                              }`}
                          >
                            {dur}
                          </button>
                        ))}
                      </div>
                      <div className="text-[12px] text-[#6e6e73]">{m.instruction}</div>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="text-[12px] font-semibold text-[#515154]">Clinical Advice</label>
                  <textarea
                    rows={2}
                    value={advice}
                    onChange={(e) => setAdvice(e.target.value)}
                    className="liquid-inset w-full mt-1 p-2.5 rounded-xl"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-black/[0.08]">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[12.5px] font-medium text-[#515154]">Follow-Up:</span>
                    {[7, 14, 30, 60, 90].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setFollowUpDays(d)}
                        className={`px-3 py-1 rounded-full text-[12px] font-medium tabular print:hidden ${followUpDays === d ? "bg-[#1d1d1f] text-white" : "bg-black/[0.05] text-[#515154]"
                          }`}
                      >
                        {d}d
                      </button>
                    ))}
                    <span className="hidden print:inline text-[12.5px] font-semibold">After {followUpDays} Days</span>
                  </div>

                  <div className="print:hidden grid grid-cols-2 sm:flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => saveAndCompleteRx(false)}
                      className="bg-[#1d1d1f] text-white font-medium px-4 py-3 sm:py-2.5 rounded-full text-[13.5px] cursor-pointer"
                    >
                      {saving ? "Saving..." : "Save Rx"}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => saveAndCompleteRx(true)}
                      className="apple-btn-primary font-semibold px-5 py-3 sm:py-2.5 rounded-full text-[13.5px] cursor-pointer"
                    >
                      Save & Print
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Practice Settings Glass Modal */}
      {showSettings && chamber && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={saveChamberSettings}
            className="liquid-glass bg-white/95 rounded-t-[28px] sm:rounded-[32px] max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-black/[0.08] pb-3">
              <h2 className="text-[18px] font-semibold text-[#1d1d1f]">Practice Settings</h2>
              <button type="button" onClick={() => setShowSettings(false)} className="p-2 rounded-full bg-black/[0.05]">
                <X className="w-4 h-4 text-[#515154]" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-[12.5px]">
              <div>
                <label className="font-medium text-[#515154]">Physician Name</label>
                <input
                  value={editDoctorName}
                  onChange={(e) => setEditDoctorName(e.target.value)}
                  className="liquid-inset w-full mt-1 px-3 py-2.5 rounded-xl"
                />
              </div>
              <div>
                <label className="font-medium text-[#515154]">Chamber Name</label>
                <input
                  value={editChamberName}
                  onChange={(e) => setEditChamberName(e.target.value)}
                  className="liquid-inset w-full mt-1 px-3 py-2.5 rounded-xl"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-medium text-[#515154]">Qualifications</label>
                <input
                  value={editQuals}
                  onChange={(e) => setEditQuals(e.target.value)}
                  className="liquid-inset w-full mt-1 px-3 py-2.5 rounded-xl"
                />
              </div>
              <div>
                <label className="font-medium text-[#515154]">Address</label>
                <input
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="liquid-inset w-full mt-1 px-3 py-2.5 rounded-xl"
                />
              </div>
              <div>
                <label className="font-medium text-[#515154]">Hours</label>
                <input
                  value={editHours}
                  onChange={(e) => setEditHours(e.target.value)}
                  className="liquid-inset w-full mt-1 px-3 py-2.5 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:col-span-2">
                <div>
                  <label className="font-medium text-[#515154]">New Fee (৳)</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={editNewFee}
                    onChange={(e) => setEditNewFee(Number(e.target.value))}
                    className="liquid-inset w-full mt-1 px-3 py-2.5 rounded-xl tabular"
                  />
                </div>
                <div>
                  <label className="font-medium text-[#515154]">Follow-Up Fee (৳)</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={editFollowFee}
                    onChange={(e) => setEditFollowFee(Number(e.target.value))}
                    className="liquid-inset w-full mt-1 px-3 py-2.5 rounded-xl tabular"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-black/[0.08] pt-3 space-y-2">
              <label className="text-[12.5px] font-medium text-[#515154] block">Add Favorite Medication</label>
              <div className="flex gap-2">
                <input
                  value={newFavName}
                  onChange={(e) => setNewFavName(e.target.value)}
                  placeholder="e.g. Tab. Monas 10mg"
                  className="liquid-inset flex-1 px-3 py-2.5 rounded-xl"
                />
                <button
                  type="button"
                  onClick={addCustomFavoriteMedicine}
                  className="bg-[#1d1d1f] text-white text-[13px] font-medium px-5 rounded-full"
                >
                  Add
                </button>
              </div>
            </div>

            <div className="pt-2">
              <button type="submit" className="apple-btn-primary w-full sm:w-auto font-semibold px-6 py-3 rounded-full text-[14px]">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}