"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { ChamberConfig, INITIAL_FAVORITE_MEDICINES, UserRole } from "@/lib/types";

interface AuthContextValue {
    user: null;
    role: UserRole;
    chamber: ChamberConfig | null;
    loading: boolean;
    logout: () => Promise<void>;
}

const DEFAULT_COMMERCIAL_CHAMBER: Omit<ChamberConfig, "id"> = {
    ownerUid: "open-workspace",
    ownerEmail: "info@growsharecapital.com",
    staffEmails: [],
    chamberName: "GrowShare Specialist Medical Center",
    doctorName: "Prof. Dr. Tareq Mahmud",
    qualifications: "MBBS, FCPS (Medicine), MD (Cardiology)",
    specialty: "Interventional Cardiology & Internal Medicine",
    bmdcRegNo: "A-38492",
    address: "GEC Circle, Nasirabad, Chattogram",
    phone: "01711000000",
    visitingHours: "Sat - Thu: 5:00 PM - 9:30 PM",
    activeDelayMinutes: 0,
    isChamberOpen: true,
    fees: {
        new: 1000,
        follow_up: 600,
        report: 0,
    },
    favoriteMedicines: INITIAL_FAVORITE_MEDICINES,
};

const AuthContext = createContext<AuthContextValue>({
    user: null,
    role: "doctor",
    chamber: null,
    loading: true,
    logout: async () => { },
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [chamber, setChamber] = useState<ChamberConfig | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const ref = doc(db, "chambers", "primary");
        const unsub = onSnapshot(
            ref,
            async (snap) => {
                if (snap.exists()) {
                    setChamber({ id: snap.id, ...(snap.data() as Omit<ChamberConfig, "id">) });
                    setLoading(false);
                } else {
                    // Auto-create default commercial chamber on first visit so no login/setup screen is needed
                    await setDoc(ref, DEFAULT_COMMERCIAL_CHAMBER);
                }
            },
            () => {
                setChamber({ id: "primary", ...DEFAULT_COMMERCIAL_CHAMBER });
                setLoading(false);
            }
        );

        return () => unsub();
    }, []);

    return (
        <AuthContext.Provider
            value={{
                user: null,
                role: "doctor", // Grants seamless access to Patient, Front Desk, and Doctor endpoints
                chamber,
                loading,
                logout: async () => { },
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useChamberAuth() {
    return useContext(AuthContext);
}