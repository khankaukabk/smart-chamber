import type { Metadata } from "next";
import { Inter, Noto_Sans_Bengali } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const bangla = Noto_Sans_Bengali({ subsets: ["bengali"], variable: "--font-bangla" });

export const metadata: Metadata = {
  title: "GrowShare Smart Paperless Chamber",
  description: "AI-Driven Paperless Chamber & Clinical Portal System for Bangladesh",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${bangla.variable}`}>
      <body className="bg-slate-50 text-slate-900 font-sans antialiased min-h-screen">
        <header className="bg-emerald-950 text-white border-b border-emerald-800 print:hidden">
          <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
            <Link href="/" className="font-bold tracking-tight flex items-center gap-2">
              <span className="bg-emerald-500 text-emerald-950 px-2 py-0.5 rounded text-xs font-extrabold">
                GROWSHARE
              </span>
              <span>Smart Paperless Chamber</span>
            </Link>
            <nav className="flex items-center gap-2 sm:gap-4 text-xs sm:text-sm font-medium">
              <Link href="/patient" className="px-3 py-1.5 rounded hover:bg-emerald-900 transition">
                1. Patient Portal
              </Link>
              <Link href="/desk" className="px-3 py-1.5 rounded hover:bg-emerald-900 transition">
                2. AI Front Desk
              </Link>
              <Link href="/doctor" className="px-3 py-1.5 rounded bg-emerald-500 text-emerald-950 font-semibold hover:bg-emerald-400 transition">
                3. Doctor Monitor
              </Link>
            </nav>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
