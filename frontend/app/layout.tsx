import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Sidebar from "@/components/Sidebar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "VedaAI - Assignment Creator",
  description: "AI-powered assessment creator and evaluator",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-[#f4f5f7]`}
      >
        <div className="min-h-screen">
          {/* Fixed sidebar on md+, top bar + drawer below md */}
          <Sidebar />

          {/* Main content: offset by the sidebar only on md+ screens, and never when printing */}
          <main className="min-w-0 p-4 sm:p-6 md:ml-[288px] md:p-8 print:m-0 print:p-0">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
