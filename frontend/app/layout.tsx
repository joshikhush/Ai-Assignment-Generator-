import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Sidebar from "@/components/Sidebar";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Examora — AI Assessment Platform",
  description: "Create smarter assessments. Teach better. An AI-powered assessment creation and management platform for teachers and educational institutions.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} font-sans antialiased bg-bg text-text`}>
        <div className="min-h-screen">
          <Sidebar />
          <main className="min-w-0 p-4 sm:p-6 md:ml-[260px] md:p-8 print:m-0 print:p-0">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
