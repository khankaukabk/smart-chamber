import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#eef2f7",
};

export const metadata: Metadata = {
  title: "Smart Medical Chamber — Clinical Workspace",
  description: "Real-Time Appointment Queue, Front Desk & Digital Prescriptions",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Smart Chamber",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body className="min-h-screen pb-safe-dock md:pb-10 selection:bg-[#0071e3]/15 selection:text-[#0071e3]">
        <AuthProvider>
          <Navbar />
          {children}
          <Toaster
            position="top-center"
            toastOptions={{
              style: {
                background: "rgba(255, 255, 255, 0.88)",
                backdropFilter: "blur(24px) saturate(180%)",
                border: "1px solid rgba(255, 255, 255, 0.9)",
                borderRadius: "18px",
                color: "#1d1d1f",
                boxShadow: "0 14px 36px -10px rgba(15, 23, 42, 0.16)",
              },
            }}
          />
        </AuthProvider>
      </body>
    </html>
  );
}