"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useChamberAuth } from "@/context/AuthContext";
import { Activity } from "lucide-react";

export function Navbar() {
    const pathname = usePathname();
    const { chamber } = useChamberAuth();

    const navLink = (href: string, label: string) => {
        const active = pathname === href;
        return (
            <Link
                href={href}
                className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${active ? "bg-emerald-500 text-emerald-950 font-bold" : "text-slate-200 hover:bg-emerald-900/70"
                    }`}
            >
                {label}
            </Link>
        );
    };

    return (
        <header className="bg-emerald-950 text-white border-b border-emerald-800/80 sticky top-0 z-40 print:hidden">
            <div className="max-w-7xl mx-auto px-4 h-15 flex items-center justify-between gap-3">
                <Link href="/" className="flex items-center gap-2.5 min-w-0">
                    <span className="bg-emerald-500 text-emerald-950 p-1.5 rounded-lg shrink-0">
                        <Activity className="w-4 h-4 stroke-[2.5]" />
                    </span>
                    <div className="truncate">
                        <div className="font-extrabold text-sm leading-tight truncate">
                            {chamber ? chamber.chamberName : "GrowShare Smart Chamber"}
                        </div>
                        <div className="text-[11px] text-emerald-300/90 truncate">
                            {chamber ? `${chamber.doctorName} • ${chamber.specialty}` : "Paperless Clinical Suite"}
                        </div>
                    </div>
                </Link>

                <nav className="flex items-center gap-1 sm:gap-2">
                    {navLink("/", "Book Serial")}
                    {navLink("/patient", "Patient Portal")}
                    {navLink("/desk", "Front Desk")}
                    {navLink("/doctor", "Doctor Monitor")}
                </nav>
            </div>
        </header>
    );
}