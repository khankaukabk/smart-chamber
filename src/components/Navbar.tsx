"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useChamberAuth } from "@/context/AuthContext";
import { CalendarPlus, ClipboardList, FileText, Stethoscope, Tv } from "lucide-react";

export function Navbar() {
    const pathname = usePathname();
    const { chamber } = useChamberAuth();

    if (pathname === "/tv") return null;

    const desktopItem = (href: string, label: string) => {
        const active = pathname === href;
        return (
            <Link
                href={href}
                className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-all ${active
                        ? "bg-[#1d1d1f] text-white shadow-sm"
                        : "text-[#515154] hover:text-[#1d1d1f] hover:bg-black/[0.04]"
                    }`}
            >
                {label}
            </Link>
        );
    };

    const mobileTabs = [
        { href: "/", label: "Book", icon: CalendarPlus },
        { href: "/patient", label: "Records", icon: FileText },
        { href: "/desk", label: "Desk", icon: ClipboardList },
        { href: "/doctor", label: "Doctor", icon: Stethoscope },
    ];

    return (
        <>
            {/* Top Floating Pill Header */}
            <div className="sticky top-2.5 z-40 px-3 sm:px-4 print:hidden">
                <header className="max-w-6xl mx-auto liquid-pill-bar rounded-full px-4 sm:px-5 h-12 sm:h-14 flex items-center justify-between gap-2">
                    <Link href="/" className="flex items-center gap-2.5 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#34c759] shadow-[0_0_10px_rgba(52,199,89,0.7)] shrink-0" />
                        <div className="truncate">
                            <span className="font-semibold text-[13.5px] sm:text-[14px] text-[#1d1d1f] tracking-tight truncate block sm:inline">
                                {chamber ? chamber.chamberName : "Smart Medical Chamber"}
                            </span>
                            <span className="hidden lg:inline text-[13px] text-[#6e6e73] ml-2">
                                {chamber?.doctorName}
                            </span>
                        </div>
                    </Link>

                    {/* Desktop Navigation */}
                    <nav className="hidden md:flex items-center gap-1">
                        {desktopItem("/", "Book")}
                        {desktopItem("/patient", "Records")}
                        {desktopItem("/desk", "Desk")}
                        {desktopItem("/doctor", "Physician")}
                        <Link
                            href="/tv"
                            title="Waiting Lounge Display"
                            className="ml-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium text-[#0071e3] bg-[#0071e3]/10 hover:bg-[#0071e3]/15 transition"
                        >
                            <Tv className="w-3.5 h-3.5" />
                            <span>Display</span>
                        </Link>
                    </nav>

                    {/* Mobile Quick Lounge TV Pill */}
                    <Link
                        href="/tv"
                        className="md:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-semibold text-[#0071e3] bg-[#0071e3]/10 shrink-0"
                    >
                        <Tv className="w-3.5 h-3.5" /> TV
                    </Link>
                </header>
            </div>

            {/* Mobile Floating iOS 26 Liquid Glass Bottom Tab Dock */}
            <nav className="md:hidden fixed inset-x-3 bottom-safe-dock z-40 print:hidden">
                <div className="liquid-pill-bar rounded-full p-1.5 grid grid-cols-4 gap-1 max-w-md mx-auto">
                    {mobileTabs.map((tab) => {
                        const active = pathname === tab.href;
                        const Icon = tab.icon;
                        return (
                            <Link
                                key={tab.href}
                                href={tab.href}
                                className={`flex flex-col items-center justify-center py-1.5 rounded-full transition-all ${active
                                        ? "bg-[#1d1d1f] text-white shadow-sm"
                                        : "text-[#515154] active:bg-black/[0.05]"
                                    }`}
                            >
                                <Icon className="w-4 h-4" />
                                <span className="text-[10.5px] font-semibold mt-0.5 leading-none">
                                    {tab.label}
                                </span>
                            </Link>
                        );
                    })}
                </div>
            </nav>
        </>
    );
}