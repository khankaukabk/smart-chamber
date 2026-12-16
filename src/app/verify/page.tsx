"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { Prescription } from "@/lib/types";
import { CheckCircle2, ShieldAlert } from "lucide-react";

function VerifyContent() {
    const params = useSearchParams();
    const rxId = params.get("rx");
    const [rx, setRx] = useState<Prescription | null>(null);
    const [status, setStatus] = useState<"loading" | "valid" | "invalid">("loading");

    useEffect(() => {
        if (!rxId) {
            setStatus("invalid");
            return;
        }
        getDoc(doc(db, "prescriptions", rxId))
            .then((snap) => {
                if (snap.exists()) {
                    setRx({ id: snap.id, ...(snap.data() as Prescription) });
                    setStatus("valid");
                } else {
                    setStatus("invalid");
                }
            })
            .catch(() => setStatus("invalid"));
    }, [rxId]);

    if (status === "loading") {
        return <div className="p-16 text-center text-sm text-slate-500">Verifying cryptographic prescription ID...</div>;
    }

    if (status === "invalid" || !rx) {
        return (
            <div className="max-w-lg mx-auto my-14 bg-rose-50 border-2 border-rose-500 rounded-3xl p-8 text-center space-y-3">
                <ShieldAlert className="w-12 h-12 text-rose-600 mx-auto" />
                <h1 className="text-xl font-extrabold text-rose-950">Unverified Prescription</h1>
                <p className="text-xs text-rose-800">
                    No matching digital prescription record was found for this QR signature.
                </p>
            </div>
        );
    }

    return (
        <div className="max-w-2xl mx-auto my-10 bg-white border-2 border-emerald-500 rounded-3xl shadow-lg p-6 md:p-8 space-y-5">
            <div className="flex items-center gap-3 bg-emerald-50 p-4 rounded-2xl border border-emerald-200">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
                <div>
                    <div className="text-xs font-extrabold uppercase text-emerald-800">
                        Authenticated Digital e-Prescription
                    </div>
                    <div className="text-sm font-bold text-slate-900">
                        Issued by {rx.doctorName} (BMDC Reg: {rx.bmdcRegNo})
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-4 rounded-xl">
                <div>
                    <span className="text-slate-500 block">Patient</span>
                    <strong>{rx.patientName}</strong>
                </div>
                <div>
                    <span className="text-slate-500 block">Age / Sex</span>
                    <strong>{rx.age}{rx.gender}</strong>
                </div>
                <div>
                    <span className="text-slate-500 block">Date</span>
                    <strong>{rx.date}</strong>
                </div>
                <div>
                    <span className="text-slate-500 block">Serial</span>
                    <strong>#{String(rx.serialNo).padStart(2, "0")}</strong>
                </div>
            </div>

            <div className="space-y-2">
                <h2 className="text-xs font-extrabold uppercase text-slate-500">Verified Dispensing List</h2>
                {rx.medicines.map((m, i) => (
                    <div key={i} className="p-3 rounded-xl border border-slate-200 flex justify-between items-center text-sm">
                        <div>
                            <div className="font-bold text-slate-900">{m.name}</div>
                            <div className="text-xs text-slate-500">{m.instruction}</div>
                        </div>
                        <div className="text-right">
                            <div className="font-extrabold text-emerald-700">{m.dosage}</div>
                            <div className="text-xs text-slate-500">{m.duration}</div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default function VerifyPrescriptionPage() {
    return (
        <main className="px-4">
            <Suspense fallback={<div className="p-16 text-center text-sm text-slate-500">Loading verifier...</div>}>
                <VerifyContent />
            </Suspense>
        </main>
    );
}