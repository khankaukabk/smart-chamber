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
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { db } from "@/lib/firebase/client";
import { useChamberAuth } from "@/context/AuthContext";
import {
  Appointment,
  PaymentMethod,
  VisitType,
  getTodayBD,
  normalizeBDPhone,
} from "@/lib/types";
import { Check, Clock, MapPin, Phone, ChevronRight } from "lucide-react";

interface ConfirmedPass {
  serial: number;
  pin: string;
  patientName: string;
  phone: string;
  etaMins: number;
}

export default function AppleGlassHomePage() {
  const { chamber } = useChamberAuth();
  const [today, setToday] = useState("");
  const [origin, setOrigin] = useState("");
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState<"M" | "F">("M");
  const [visitType, setVisitType] = useState<VisitType>("new");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("bKash");
  const [paymentRef, setPaymentRef] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<ConfirmedPass | null>(null);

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

  const inRoom = appointments.find((a) => a.status === "in_room");
  const waitingCount = appointments.filter(
    (a) => a.status === "waiting" || a.status === "en_route"
  ).length;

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
            chiefComplaint: "Online Appointment",
          },
          feeAmount: chamber.fees[visitType],
          paymentMethod,
          paymentStatus: paymentMethod === "Cash" ? "pending" : "paid",
          paymentRef: paymentRef.trim(),
          bookedBy: "patient_online",
          createdAt: Date.now(),
        } satisfies Appointment);
      });

      const etaMins = waitingCount * 8 + (chamber.activeDelayMinutes || 0);
      setConfirmed({
        serial: assigned,
        pin,
        patientName: name.trim(),
        phone: cleanPhone,
        etaMins,
      });
      toast.success(`Serial #${String(assigned).padStart(2, "0")} reserved`);
      setName("");
      setPaymentRef("");
    } catch {
      toast.error("Unable to reserve serial. Check connection.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="max-w-6xl mx-auto px-3.5 sm:px-4 pt-5 sm:pt-8 pb-6">
      <div className="grid lg:grid-cols-12 gap-5 sm:gap-7 items-start">
        {/* Right on Desktop / FIRST on Mobile Phone: Instant Booking Sheet */}
        <section className="lg:col-span-5 lg:order-2">
          {confirmed ? (
            <div className="liquid-glass rounded-[28px] sm:rounded-[32px] p-5 sm:p-7 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[12px] text-[#6e6e73] font-medium">{today}</div>
                  <div className="text-[17px] font-semibold text-[#1d1d1f]">Appointment Pass</div>
                </div>
                <span className="w-8 h-8 rounded-full bg-[#34c759]/15 text-[#248a3d] flex items-center justify-center">
                  <Check className="w-4 h-4 stroke-[2.5]" />
                </span>
              </div>

              <div className="rounded-[22px] bg-white/75 border border-white p-4 sm:p-5 flex items-center justify-between">
                <div>
                  <div className="text-[12px] text-[#6e6e73]">Serial Number</div>
                  <div className="text-4xl sm:text-5xl font-semibold text-[#1d1d1f] tabular mt-0.5">
                    #{String(confirmed.serial).padStart(2, "0")}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[12px] text-[#6e6e73]">Estimated Wait</div>
                  <div className="text-lg sm:text-xl font-semibold text-[#0071e3] tabular mt-0.5">
                    ~{confirmed.etaMins} min
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-[13px]">
                <div className="rounded-2xl bg-white/55 border border-white/80 p-3">
                  <span className="text-[#6e6e73] text-[11.5px] block">Patient</span>
                  <span className="font-semibold text-[#1d1d1f] truncate block">{confirmed.patientName}</span>
                </div>
                <div className="rounded-2xl bg-white/55 border border-white/80 p-3">
                  <span className="text-[#6e6e73] text-[11.5px] block">Records PIN</span>
                  <span className="font-semibold text-[#0071e3] tabular">{confirmed.pin}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-black/[0.06] flex items-center justify-between gap-3">
                <div className="space-y-2">
                  <p className="text-[12px] text-[#6e6e73]">
                    Present this pass at reception or follow the live queue online.
                  </p>
                  <div className="flex gap-4 text-[13px]">
                    <Link href="/patient" className="text-[#0071e3] font-semibold hover:underline">
                      Open Records
                    </Link>
                    <button
                      onClick={() => setConfirmed(null)}
                      className="text-[#6e6e73] hover:text-[#1d1d1f] font-medium"
                    >
                      New Booking
                    </button>
                  </div>
                </div>
                {origin && (
                  <div className="p-2 bg-white rounded-2xl border border-black/[0.06] shrink-0">
                    <QRCodeSVG value={`${origin}/patient?phone=${confirmed.phone}`} size={64} />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="liquid-glass rounded-[28px] sm:rounded-[32px] p-5 sm:p-8 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-[20px] sm:text-[22px] font-semibold text-[#1d1d1f]">Reserve a Serial</h2>
                  <p className="text-[12.5px] text-[#6e6e73] mt-0.5">
                    Live queue: <strong>{inRoom ? `Serving #${String(inRoom.serialNo).padStart(2, "0")}` : `${waitingCount} ahead`}</strong>
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#0071e3]/10 text-[#0071e3] text-[12px] font-semibold tabular shrink-0">
                  Next #{String(appointments.length + 1).padStart(2, "0")}
                </span>
              </div>

              <form onSubmit={handleQuickBook} className="space-y-4">
                <div>
                  <label className="text-[12.5px] font-medium text-[#515154]">Visit Type</label>
                  <div className="apple-segment-track grid grid-cols-3 gap-1 mt-1.5">
                    {(
                      [
                        ["new", "New", chamber?.fees.new ?? 1000],
                        ["follow_up", "Follow-Up", chamber?.fees.follow_up ?? 600],
                        ["report", "Report", chamber?.fees.report ?? 0],
                      ] as const
                    ).map(([key, label, fee]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setVisitType(key)}
                        className={`py-2 px-1.5 rounded-[11px] text-center transition-all cursor-pointer ${visitType === key ? "apple-segment-active" : "text-[#515154]"
                          }`}
                      >
                        <div className="text-[11.5px] sm:text-[12px] font-medium truncate">{label}</div>
                        <div className="text-[12px] font-semibold tabular">৳{fee}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-[12.5px] font-medium text-[#515154]">Patient Name</label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full name"
                      className="liquid-inset w-full mt-1 px-3.5 py-2.5 rounded-[14px]"
                    />
                  </div>

                  {/* Mobile-First 2-Row Split -> Desktop 12-Col */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-6">
                      <label className="text-[12.5px] font-medium text-[#515154]">Mobile Number</label>
                      <input
                        required
                        type="tel"
                        inputMode="numeric"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="017XXXXXXXX"
                        className="liquid-inset w-full mt-1 px-3.5 py-2.5 rounded-[14px] tabular"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 sm:col-span-6">
                      <div>
                        <label className="text-[12.5px] font-medium text-[#515154]">Age</label>
                        <input
                          required
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={120}
                          value={age}
                          onChange={(e) => setAge(e.target.value)}
                          placeholder="Yrs"
                          className="liquid-inset w-full mt-1 px-3 py-2.5 rounded-[14px] tabular"
                        />
                      </div>
                      <div>
                        <label className="text-[12.5px] font-medium text-[#515154]">Sex</label>
                        <div className="apple-segment-track grid grid-cols-2 mt-1 h-[42px] items-center">
                          {(["M", "F"] as const).map((g) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() => setGender(g)}
                              className={`h-full rounded-[10px] text-[12.5px] font-semibold transition ${gender === g ? "apple-segment-active" : "text-[#515154]"
                                }`}
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-[12.5px] font-medium text-[#515154]">Payment Method</label>
                  <div className="apple-segment-track grid grid-cols-4 gap-1 mt-1.5">
                    {(["bKash", "Nagad", "Card", "Cash"] as PaymentMethod[]).map((pm) => (
                      <button
                        key={pm}
                        type="button"
                        onClick={() => setPaymentMethod(pm)}
                        className={`py-2 rounded-[10px] text-[12px] font-medium transition cursor-pointer ${paymentMethod === pm ? "apple-segment-active font-semibold" : "text-[#515154]"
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
                      placeholder={`${paymentMethod} Transaction ID (Optional)`}
                      className="liquid-inset w-full mt-2.5 px-3.5 py-2 rounded-[12px]"
                    />
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting || !today}
                  className="apple-btn-primary w-full font-semibold py-3.5 rounded-full text-[15px] disabled:opacity-50 cursor-pointer mt-1"
                >
                  {submitting
                    ? "Reserving..."
                    : `Reserve Serial #${String(appointments.length + 1).padStart(2, "0")}`}
                </button>
              </form>
            </div>
          )}
        </section>

        {/* Left on Desktop / Second on Phone: Physician Profile & Live Telemetry */}
        <section className="lg:col-span-7 lg:order-1 space-y-5">
          <div className="liquid-glass rounded-[28px] sm:rounded-[32px] p-6 sm:p-10 space-y-6 sm:space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/70 border border-white text-[12px] font-medium text-[#515154]">
                <span className="w-2 h-2 rounded-full bg-[#34c759]" />
                Online Booking Open
              </div>
              <span className="text-[12px] text-[#6e6e73] tabular">
                BMDC Reg. {chamber?.bmdcRegNo}
              </span>
            </div>

            <div className="space-y-1.5 sm:space-y-2">
              <h1 className="text-2xl sm:text-3xl md:text-[42px] font-semibold tracking-tight text-[#1d1d1f] leading-[1.12]">
                {chamber?.doctorName || "Prof. Dr. Tareq Mahmud"}
              </h1>
              <p className="text-[14px] sm:text-[15px] font-medium text-[#0071e3]">
                {chamber?.qualifications}
              </p>
              <p className="text-[13px] sm:text-[14px] text-[#6e6e73]">{chamber?.specialty}</p>
            </div>

            {chamber && chamber.activeDelayMinutes > 0 && (
              <div className="rounded-2xl bg-[#ff9f0a]/12 border border-[#ff9f0a]/30 px-4 py-3 text-[13px] font-medium text-[#8a5300]">
                Schedule update: Consultation starts +{chamber.activeDelayMinutes} minutes later today.
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
              <div className="rounded-[20px] bg-white/65 border border-white/80 p-3.5 sm:p-4 shadow-2xs">
                <div className="text-[11px] sm:text-[12px] text-[#6e6e73] font-medium">Serving</div>
                <div className="text-2xl sm:text-3xl font-semibold text-[#1d1d1f] mt-1 tabular">
                  {inRoom ? `#${String(inRoom.serialNo).padStart(2, "0")}` : "—"}
                </div>
              </div>
              <div className="rounded-[20px] bg-white/65 border border-white/80 p-3.5 sm:p-4 shadow-2xs">
                <div className="text-[11px] sm:text-[12px] text-[#6e6e73] font-medium">In Queue</div>
                <div className="text-2xl sm:text-3xl font-semibold text-[#1d1d1f] mt-1 tabular">
                  {waitingCount}
                </div>
              </div>
              <div className="rounded-[20px] bg-[#0071e3]/[0.08] border border-[#0071e3]/20 p-3.5 sm:p-4">
                <div className="text-[11px] sm:text-[12px] text-[#0071e3] font-medium">Next</div>
                <div className="text-2xl sm:text-3xl font-semibold text-[#0071e3] mt-1 tabular">
                  #{String(appointments.length + 1).padStart(2, "0")}
                </div>
              </div>
            </div>

            <div className="pt-4 sm:pt-5 border-t border-black/[0.06] grid sm:grid-cols-2 gap-2.5 sm:gap-3 text-[13px] text-[#515154]">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#0071e3] shrink-0 mt-0.5" />
                <span>{chamber?.chamberName}, {chamber?.address}</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#0071e3] shrink-0" />
                <span>{chamber?.visitingHours}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#0071e3] shrink-0" />
                <a href={`tel:${chamber?.phone}`} className="tabular hover:underline">
                  {chamber?.phone}
                </a>
              </div>
              <div className="flex items-center">
                <Link
                  href="/patient"
                  className="inline-flex items-center gap-0.5 text-[#0071e3] font-medium hover:underline"
                >
                  Digital Prescriptions <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3.5">
            {[
              {
                title: "Live Queue Telemetry",
                desc: "Track active serial progress in real time from your phone before leaving home.",
              },
              {
                title: "Typed Digital Rx",
                desc: "Legible dosage schedules with instant QR verification for any pharmacy.",
              },
              {
                title: "Private Record Vault",
                desc: "Protected by your 4-digit PIN with lifetime cloud access.",
              },
            ].map((item) => (
              <div key={item.title} className="liquid-glass rounded-[22px] p-4 sm:p-5 space-y-1">
                <h3 className="font-semibold text-[14px] text-[#1d1d1f]">{item.title}</h3>
                <p className="text-[12.5px] text-[#6e6e73] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}