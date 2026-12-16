"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { useChamberAuth } from "@/context/AuthContext";
import { Appointment, getTodayBD } from "@/lib/types";
import { ArrowLeft, Volume2, VolumeX } from "lucide-react";

function playHospitalChimeAndSpeak(serialNo: number, soundEnabled: boolean) {
    if (!soundEnabled || typeof window === "undefined") return;

    try {
        const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const playTone = (freq: number, start: number, dur: number) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
            gain.gain.setValueAtTime(0.16, ctx.currentTime + start);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + dur);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + start);
            osc.stop(ctx.currentTime + start + dur);
        };
        playTone(659.25, 0, 0.45);
        playTone(523.25, 0.35, 0.65);
    } catch {
        // AudioContext requires initial user click
    }

    if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const msg = new SpeechSynthesisUtterance(
            `Serial number ${serialNo}. Please proceed to the consultation room.`
        );
        msg.rate = 0.92;
        setTimeout(() => window.speechSynthesis.speak(msg), 900);
    }
}

export default function AppleSpatialWallTV() {
    const { chamber } = useChamberAuth();
    const [today, setToday] = useState("");
    const [clock, setClock] = useState("");
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [soundEnabled, setSoundEnabled] = useState(false);
    const lastAnnouncedSerial = useRef<number | null>(null);

    useEffect(() => {
        const currentDay = getTodayBD();
        setToday(currentDay);

        const updateClock = () => {
            setClock(
                new Intl.DateTimeFormat("en-US", {
                    timeZone: "Asia/Dhaka",
                    hour: "numeric",
                    minute: "2-digit",
                }).format(new Date())
            );
        };
        updateClock();
        const timer = setInterval(updateClock, 1000);

        const q = query(
            collection(db, "appointments"),
            where("chamberId", "==", "primary"),
            where("date", "==", currentDay)
        );
        const unsub = onSnapshot(q, (snap) => {
            const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Appointment) }));
            list.sort((a, b) => a.serialNo - b.serialNo);
            setAppointments(list);
        });

        return () => {
            clearInterval(timer);
            unsub();
        };
    }, []);

    const inRoom = appointments.find((a) => a.status === "in_room");
    const upNext = appointments
        .filter((a) => a.status === "waiting" || a.status === "en_route")
        .slice(0, 5);

    useEffect(() => {
        if (inRoom && inRoom.serialNo !== lastAnnouncedSerial.current) {
            lastAnnouncedSerial.current = inRoom.serialNo;
            playHospitalChimeAndSpeak(inRoom.serialNo, soundEnabled);
        }
    }, [inRoom, soundEnabled]);

    return (
        <main
            className="min-h-screen text-white flex flex-col justify-between p-8 md:p-12 select-none"
            style={{
                background:
                    "radial-gradient(at 18% 15%, rgba(0, 113, 227, 0.28) 0px, transparent 50%), radial-gradient(at 85% 80%, rgba(52, 199, 89, 0.18) 0px, transparent 50%), #0b0c10",
            }}
        >
            <header className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-white">
                        {chamber?.chamberName || "Specialist Medical Center"}
                    </h1>
                    <p className="text-white/60 text-sm md:text-base">
                        {chamber?.doctorName} · {chamber?.specialty}
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        onClick={() => {
                            const next = !soundEnabled;
                            setSoundEnabled(next);
                            if (next && inRoom) playHospitalChimeAndSpeak(inRoom.serialNo, true);
                        }}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-[13px] font-medium transition cursor-pointer ${soundEnabled
                                ? "bg-white text-[#1d1d1f]"
                                : "liquid-glass-dark text-white/80 hover:text-white"
                            }`}
                    >
                        {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                        {soundEnabled ? "Voice Chime Active" : "Enable Audio Chime"}
                    </button>
                    <div className="liquid-glass-dark px-5 py-2 rounded-full text-right tabular">
                        <span className="text-white/60 text-sm mr-2.5">{today}</span>
                        <span className="text-lg font-semibold">{clock}</span>
                    </div>
                    <Link
                        href="/doctor"
                        className="p-2.5 rounded-full liquid-glass-dark text-white/60 hover:text-white"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </Link>
                </div>
            </header>

            <section className="grid lg:grid-cols-12 gap-8 my-auto py-8">
                <div className="lg:col-span-7 liquid-glass-dark rounded-[40px] p-10 md:p-14 flex flex-col justify-between">
                    <div className="inline-flex items-center gap-2.5 text-white/70 text-sm font-medium">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#34c759] shadow-[0_0_12px_#34c759]" />
                        Now Serving
                    </div>

                    <div className="my-10">
                        <div className="text-8xl md:text-[10.5rem] font-semibold leading-none tracking-tight text-white tabular">
                            {inRoom ? `#${String(inRoom.serialNo).padStart(2, "0")}` : "—"}
                        </div>
                        <div className="text-2xl md:text-4xl font-medium text-white/85 mt-5 truncate">
                            {inRoom ? inRoom.patientName : "Standby for Next Serial"}
                        </div>
                    </div>

                    <div className="text-white/45 text-sm">
                        Please proceed to the consultation room when your serial is announced.
                    </div>
                </div>

                <div className="lg:col-span-5 liquid-glass-dark rounded-[40px] p-9 flex flex-col justify-between">
                    <div>
                        <h2 className="text-sm text-white/50 font-medium mb-5">
                            Up Next ({upNext.length})
                        </h2>
                        <div className="space-y-3">
                            {upNext.length === 0 ? (
                                <div className="py-16 text-center text-white/35 text-sm">
                                    Queue is clear.
                                </div>
                            ) : (
                                upNext.map((a, idx) => (
                                    <div
                                        key={a.id}
                                        className={`px-5 py-4 rounded-3xl flex items-center justify-between ${idx === 0
                                                ? "bg-white/12 border border-white/20"
                                                : "bg-white/[0.04] border border-white/[0.06]"
                                            }`}
                                    >
                                        <div className="flex items-center gap-4">
                                            <span className="text-2xl font-semibold text-[#5ac8fa] tabular">
                                                #{String(a.serialNo).padStart(2, "0")}
                                            </span>
                                            <span className="text-lg font-medium text-white truncate max-w-[200px]">
                                                {a.patientName}
                                            </span>
                                        </div>
                                        <span className="text-xs font-medium px-3 py-1 rounded-full bg-white/10 text-white/80">
                                            {a.status === "waiting" ? "In Lounge" : "En Route"}
                                        </span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    <div className="pt-6 border-t border-white/10 text-xs text-white/45 flex justify-between">
                        <span>Real-time clinical queue</span>
                        <span>Paperless Chamber</span>
                    </div>
                </div>
            </section>

            <footer className="flex flex-wrap items-center justify-between gap-4 text-xs text-white/45">
                {chamber && chamber.activeDelayMinutes > 0 ? (
                    <div className="bg-[#ff9f0a]/20 border border-[#ff9f0a]/40 text-[#ffd60a] font-medium px-4 py-2 rounded-full">
                        Schedule update: Consultation running +{chamber.activeDelayMinutes} minutes behind schedule.
                    </div>
                ) : (
                    <div>Schedule Status: <span className="text-white/80">On Time</span></div>
                )}
                <div>Smart Clinical Suite</div>
            </footer>
        </main>
    );
}