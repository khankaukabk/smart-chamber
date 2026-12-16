import Link from "next/link";
import { Monitor, FileText, Smartphone, Users, ShieldCheck, ArrowRight } from "lucide-react";
import { DEFAULT_CHAMBER } from "@/lib/types";

export default function HomePage() {
  return (
    <main className="max-w-7xl mx-auto px-4 py-10 space-y-12">
      <section className="bg-gradient-to-br from-emerald-950 to-slate-900 text-white rounded-2xl p-8 md:p-12 shadow-xl">
        <div className="max-w-3xl space-y-4">
          <p className="text-emerald-400 text-xs font-bold uppercase tracking-widest">
            GrowShare Capital LLC • Healthcare AI & Chamber Automation
          </p>
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight leading-tight">
            Smart Paperless Chamber & Clinical Portal System
          </h1>
          <p className="text-slate-300 text-base md:text-lg">
            Engineered for busy specialist physicians, private chambers, and clinics in Bangladesh.
            Synchronize the Patient Mobile Portal, 1–2 Staff Front Desk, and Clutter-Free Today-Only Doctor Monitor in real time.
          </p>
          <div className="pt-4 flex flex-wrap gap-3">
            <Link
              href="/doctor"
              className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-bold px-5 py-3 rounded-xl transition"
            >
              Launch Doctor Monitor <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/desk"
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white font-semibold px-5 py-3 rounded-xl transition"
            >
              Open 1-2 Staff Front Desk
            </Link>
            <Link
              href="/patient"
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white font-semibold px-5 py-3 rounded-xl transition"
            >
              24/7 Patient Serial & Rx Portal
            </Link>
          </div>
        </div>
      </section>

      <section className="grid md:grid-cols-4 gap-5">
        {[
          {
            icon: Monitor,
            title: "Today-Only Doctor Monitor",
            desc: "Shows strictly today's active serials—zero old file clutter—with 1-tap longitudinal history.",
          },
          {
            icon: FileText,
            title: "100% Typed Bangla/English Rx",
            desc: "60-second digital prescriptions with clear বাংলা meal rules and QR verification.",
          },
          {
            icon: Smartphone,
            title: "24/7 Patient Self-Service",
            desc: "Patients book serials, track live queue & doctor ETA, and download past prescriptions.",
          },
          {
            icon: Users,
            title: "Lean 1–2 Staff AI Front Desk",
            desc: "Atomic serial transactions prevent double-booking with automated bKash, Nagad, Card & Cash ledger.",
          },
        ].map((item) => (
          <div key={item.title} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-2">
            <item.icon className="w-7 h-7 text-emerald-600" />
            <h3 className="font-bold text-slate-900">{item.title}</h3>
            <p className="text-sm text-slate-600">{item.desc}</p>
          </div>
        ))}
      </section>

      <section className="bg-emerald-50 border border-emerald-200 rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold uppercase">
            <ShieldCheck className="w-4 h-4" /> Pre-Configured Live Demo Chamber
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            {DEFAULT_CHAMBER.doctorName} — {DEFAULT_CHAMBER.qualifications}
          </h2>
          <p className="text-sm text-slate-600">
            {DEFAULT_CHAMBER.name} • {DEFAULT_CHAMBER.address} • Fees: New ৳{DEFAULT_CHAMBER.fees.new} | Follow-Up ৳{DEFAULT_CHAMBER.fees.follow_up} | Report ৳{DEFAULT_CHAMBER.fees.report}
          </p>
        </div>
        <Link
          href="/desk"
          className="bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold px-4 py-2.5 rounded-lg shrink-0"
        >
          Seed Demo Patients at Front Desk →
        </Link>
      </section>
    </main>
  );
}
