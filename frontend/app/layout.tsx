import type { Metadata } from "next";
import { Inter, Outfit } from "next/font/google";
import "./globals.css";
import Sidebar from "@/components/Sidebar";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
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
      <body className={`${inter.variable} ${outfit.variable} font-sans antialiased bg-bg text-text`}>
        {/* Background blobs */}
        <div className="fixed inset-0 pointer-events-none overflow-hidden print:hidden" aria-hidden="true">
          <div className="absolute -top-[20%] -left-[10%] w-[60vw] h-[60vw] rounded-full"
            style={{ background: "radial-gradient(circle, #E3DCFF 0%, transparent 70%)" }} />
          <div className="absolute top-[10%] -right-[10%] w-[50vw] h-[50vw] rounded-full"
            style={{ background: "radial-gradient(circle, #FFE0CF 0%, transparent 70%)" }} />
          <div className="absolute -bottom-[15%] left-[20%] w-[50vw] h-[50vw] rounded-full"
            style={{ background: "radial-gradient(circle, #D3F2E6 0%, transparent 70%)" }} />
        </div>

        <div className="relative min-h-screen p-4 md:p-6 print:p-0">
          <div className="flex gap-6 max-w-[1600px] mx-auto">
            <Sidebar />
            <main className="min-w-0 flex-1 md:ml-0 print:m-0">
              {children}
            </main>
          </div>
        </div>
      </body>
    </html>
  );
}
