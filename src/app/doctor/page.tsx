"use client";

import { useEffect, useState } from "react";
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
import { db } from "@/lib/firebase/client";
import {
  Appointment,
  DEFAULT_CHAMBER,
  MedicineItem,
  Prescription,
  getTodayBD,
} from "@/lib/types";
import { FileCheck2, History, PhoneCall, Printer, Plus, Trash2, X } from "lucide-react";

const FAVORITE_MEDICINES: MedicineItem[] = [
  { name: "Tab. Bizoran 5/20", dosage: "0 + 0 + 1", instructionBn: "After Dinner", duration: "30 Days" },
  { name: "Tab. Rosuva 10mg", dosage: "0 + 0 + 1", instructionBn: "After Dinner", duration: "30 Days" },
  { name: "Cap. Sergel 20mg", dosage: "1 + 0 + 1", instructionBn: "30 Minutes Before Meal", duration: "14 Days" },
  { name: "Tab. Napa Extend 665mg", dosage: "1 + 1 + 1", instructionBn: "After Meal (For Fever or Pain)", duration: "5 Days" },
];

export default function DoctorMonitorPage() {
  const [today, setToday] = useState("");
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const [pastPrescriptions, setPastPrescriptions] = useState<Prescription[]>([]);

  const [diagnosis, setDiagnosis] = useState("");
  const [medicines, setMedicines] = useState<MedicineItem[]>([FAVORITE_MEDICINES[0]]);
  const [testsRecommended, setTestsRecommended] = useState("CBC, Serum Creatinine, Fasting Lipid Profile, ECG");
  const [adviceBn, setAdviceBn] = useState("Avoid excess salt and oily food. Walk 30 minutes daily. Take prescribed medications regularly.");
  const [followUpDays, setFollowUpDays] = useState(14);
  const [savingRx, setSavingRx] = useState(false);

  useEffect(() => {
    const currentDay = getTodayBD();
    setToday(currentDay);

    const q = query(
      collection(db, "appointments"),
      where("chamberId", "==", DEFAULT_CHAMBER.id),
      where("date", "==", currentDay)
    );
    return onSnapshot(q, (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Appointment) }));
      rows.sort((a, b) => a.serialNo - b.serialNo);
      setAppointments(rows);
    });
  }, []);

  async function openPatientDrawer(appt: Appointment) {
    setSelectedAppt(appt);
    setDiagnosis(appt.vitals.chiefComplaint);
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
    setPastPrescriptions(history);
  }

  async function callNextWaiting() {
    const nextWaiting = appointments.find((a) => a.status === "waiting");
    if (nextWaiting) {
      await openPatientDrawer(nextWaiting);
    }
  }

  function addFavoriteMed(med: MedicineItem) {
    setMedicines((prev) => [...prev, { ...med }]);
  }

  function updateMed(idx: number, field: keyof MedicineItem, value: string) {
    setMedicines((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m)));
  }

  async function issueDigitalRx() {
    if (!selectedAppt?.id) return;
    const activeDay = today || getTodayBD();
    setSavingRx(true);
    try {
      const rx: Prescription = {
        appointmentId: selectedAppt.id,
        chamberId: DEFAULT_CHAMBER.id,
        date: activeDay,
        serialNo: selectedAppt.serialNo,
        patientName: selectedAppt.patientName,
        patientPhone: selectedAppt.patientPhone,
        age: selectedAppt.age,
        gender: selectedAppt.gender,
        diagnosis,
        vitalsSummary: `BP ${selectedAppt.vitals.bp} | Pulse ${selectedAppt.vitals.pulse}`,
        medicines,
        testsRecommended,
        adviceBn,
        followUpDays,
        createdAt: Date.now(),
      };
      const docRef = await addDoc(collection(db, "prescriptions"), rx);
      await updateDoc(doc(db, "appointments", selectedAppt.id), {
        status: "completed",
        prescriptionId: docRef.id,
      });
      setSelectedAppt(null);
    } finally {
      setSavingRx(false);
    }
  }

  const totalRevenue = appointments.reduce((s, a) => s + a.feeAmount, 0);

  return (
    <main className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="print:hidden flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 text-white p-6 rounded-2xl">
        <div>
          <span className="text-emerald-400 text-xs font-bold uppercase tracking-wider">
            Clutter-Free Doctor's Chamber Monitor - Today's Patients Only {today ? `(${today})` : ""}
          </span>
          <h1 className="text-2xl font-extrabold mt-0.5">{DEFAULT_CHAMBER.doctorName}</h1>
          <p className="text-xs text-slate-400">
            Archived patients remain encrypted in cloud storage—only today's active queue appears below.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="bg-white/10 px-4 py-2 rounded-xl text-right">
            <div className="text-[11px] text-slate-300">Today's Revenue ({appointments.length} Pts)</div>
            <div className="text-lg font-extrabold text-emerald-400">BDT {totalRevenue.toLocaleString()}</div>
          </div>
          <button
            onClick={callNextWaiting}
            className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-bold px-4 py-3 rounded-xl text-sm transition"
          >
            <PhoneCall className="w-4 h-4" /> Call Next Serial
          </button>
        </div>
      </div>

      <div className="print:hidden bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-100 text-slate-600 text-xs uppercase border-b border-slate-200">
              <th className="py-3.5 px-4">Today's Serial</th>
              <th className="py-3.5 px-4">Patient & Visit Type</th>
              <th className="py-3.5 px-4">Instant Patient History & Vitals</th>
              <th className="py-3.5 px-4 text-right">Paperless Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {appointments.length === 0 ? (
              <tr>
                <td colSpan={4} className="p-10 text-center text-slate-500">
                  No active serials for today {today ? `(${today})` : ""}. Visit <strong>2. AI Front Desk</strong> to load demo patients.
                </td>
              </tr>
            ) : (
              appointments.map((a) => (
                <tr key={a.id} className={a.status === "in_room" ? "bg-emerald-50/70" : "hover:bg-slate-50"}>
                  <td className="py-4 px-4 font-bold">
                    <span className="text-base mr-2">#{String(a.serialNo).padStart(2, "0")}</span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-semibold capitalize ${a.status === "in_room"
                          ? "bg-emerald-600 text-white"
                          : a.status === "waiting"
                            ? "bg-amber-100 text-amber-800"
                            : a.status === "completed"
                              ? "bg-slate-200 text-slate-700"
                              : "bg-blue-100 text-blue-800"
                        }`}
                    >
                      {a.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <div className="font-bold text-slate-900">
                      {a.patientName}, {a.age}{a.gender}
                    </div>
                    <div className="text-xs text-slate-500 capitalize">
                      {a.visitType.replace("_", "-")} | {a.patientPhone}
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <div className="text-slate-800 font-medium">{a.vitals.chiefComplaint}</div>
                    <div className="text-xs text-slate-500">
                      BP: {a.vitals.bp} | Pulse: {a.vitals.pulse} | {a.pastVisitsCount} Past Visits on Cloud
                    </div>
                  </td>
                  <td className="py-4 px-4 text-right">
                    <button
                      onClick={() => openPatientDrawer(a)}
                      className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg transition"
                    >
                      <FileCheck2 className="w-4 h-4" />
                      {a.status === "completed" ? "View History & Rx" : "Open History & Typed Rx"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectedAppt && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end print:static print:bg-white">
          <div className="bg-white w-full max-w-4xl h-full overflow-y-auto p-6 md:p-8 space-y-6 print:max-w-none print:p-0 print:overflow-visible">
            <div className="flex items-start justify-between border-b-2 border-emerald-800 pb-4">
              <div>
                <h2 className="text-xl font-extrabold text-emerald-950">{DEFAULT_CHAMBER.doctorName}</h2>
                <p className="text-xs font-semibold text-slate-700">{DEFAULT_CHAMBER.qualifications}</p>
                <p className="text-xs text-slate-600">
                  {DEFAULT_CHAMBER.specialty} | BMDC Reg: {DEFAULT_CHAMBER.bmdcRegNo}
                </p>
                <p className="text-xs text-slate-500">{DEFAULT_CHAMBER.name} - {DEFAULT_CHAMBER.address}</p>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-3 py-2 rounded-lg"
                >
                  <Printer className="w-4 h-4" /> Print / Save PDF
                </button>
                <button
                  onClick={() => setSelectedAppt(null)}
                  className="p-2 rounded-lg hover:bg-slate-100 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 flex flex-wrap justify-between text-xs gap-2">
              <div><strong>Patient:</strong> {selectedAppt.patientName} ({selectedAppt.age}{selectedAppt.gender})</div>
              <div><strong>Serial:</strong> #{String(selectedAppt.serialNo).padStart(2, "0")}</div>
              <div><strong>Vitals:</strong> BP {selectedAppt.vitals.bp}, Pulse {selectedAppt.vitals.pulse}</div>
              <div><strong>Date:</strong> {today}</div>
            </div>

            {pastPrescriptions.length > 0 && (
              <div className="print:hidden bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2">
                <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                  <History className="w-4 h-4" /> Instant Longitudinal History ({pastPrescriptions.length} Previous Cloud Rx Found)
                </div>
                {pastPrescriptions.slice(0, 2).map((h) => (
                  <div key={h.id} className="text-xs text-amber-950 bg-white/80 p-2.5 rounded border border-amber-100">
                    <strong>{h.date}:</strong> {h.diagnosis} -{" "}
                    {h.medicines.map((m) => m.name).join(", ")}
                  </div>
                ))}
              </div>
            )}

            <div className="grid md:grid-cols-3 gap-6">
              <div className="space-y-4 md:border-r md:pr-5 border-slate-200">
                <div>
                  <label className="text-xs font-bold uppercase text-slate-600">Chief Complaint / Diagnosis</label>
                  <textarea
                    rows={3}
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    className="w-full mt-1 p-2.5 border rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-slate-600">Investigations Advised</label>
                  <textarea
                    rows={3}
                    value={testsRecommended}
                    onChange={(e) => setTestsRecommended(e.target.value)}
                    className="w-full mt-1 p-2.5 border rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="md:col-span-2 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-serif font-bold text-emerald-900">Rx</span>
                  <div className="print:hidden flex flex-wrap gap-1.5">
                    {FAVORITE_MEDICINES.map((fav) => (
                      <button
                        key={fav.name}
                        type="button"
                        onClick={() => addFavoriteMed(fav)}
                        className="text-[11px] bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 px-2 py-1 rounded font-semibold"
                      >
                        + {fav.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  {medicines.map((m, idx) => (
                    <div key={idx} className="p-3 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2">
                      <div className="grid grid-cols-12 gap-2 items-center">
                        <input
                          value={m.name}
                          onChange={(e) => updateMed(idx, "name", e.target.value)}
                          placeholder="Medicine Brand & Strength"
                          className="col-span-6 px-2.5 py-1.5 border rounded text-sm font-bold bg-white"
                        />
                        <input
                          value={m.dosage}
                          onChange={(e) => updateMed(idx, "dosage", e.target.value)}
                          placeholder="1 + 0 + 1"
                          className="col-span-3 px-2.5 py-1.5 border rounded text-sm text-center font-semibold bg-white"
                        />
                        <input
                          value={m.duration}
                          onChange={(e) => updateMed(idx, "duration", e.target.value)}
                          placeholder="14 Days"
                          className="col-span-2 px-2 py-1.5 border rounded text-xs bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => setMedicines((prev) => prev.filter((_, i) => i !== idx))}
                          className="col-span-1 text-red-500 hover:text-red-700 flex justify-center print:hidden"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <input
                        value={m.instructionBn}
                        onChange={(e) => updateMed(idx, "instructionBn", e.target.value)}
                        placeholder="Meal Instruction (e.g. After Meal / 30m Before Meal)"
                        className="w-full px-2.5 py-1 border rounded text-xs text-slate-700 bg-white"
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      addFavoriteMed({ name: "", dosage: "1 + 0 + 1", instructionBn: "After Meal", duration: "7 Days" })
                    }
                    className="print:hidden inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Blank Medicine Row
                  </button>
                </div>

                <div>
                  <label className="text-xs font-bold uppercase text-slate-600">
                    Patient Advice & Lifestyle Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={adviceBn}
                    onChange={(e) => setAdviceBn(e.target.value)}
                    className="w-full mt-1 p-2.5 border rounded-lg text-sm"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <div className="text-xs font-semibold">
                    Follow-Up After:{" "}
                    <input
                      type="number"
                      value={followUpDays}
                      onChange={(e) => setFollowUpDays(Number(e.target.value))}
                      className="w-16 px-2 py-1 border rounded text-center mx-1"
                    />{" "}
                    Days
                  </div>
                  <button
                    type="button"
                    disabled={savingRx}
                    onClick={issueDigitalRx}
                    className="print:hidden bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition"
                  >
                    {savingRx ? "Encrypting & Saving Rx..." : "Complete Visit & Send Digital Rx to Patient Portal"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}