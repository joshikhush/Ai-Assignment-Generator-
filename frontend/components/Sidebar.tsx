"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, Menu, Sparkles, X } from "lucide-react";
import { API_URL } from "@/lib/api";
import { SCHOOL_LOCATION, SCHOOL_NAME } from "@/lib/config";

export default function Sidebar() {
  const pathname = usePathname();
  const [count, setCount] = useState<number | null>(null);
  // The drawer remembers which route it was opened on, so navigating closes it automatically.
  const [openOnPath, setOpenOnPath] = useState<string | null>(null);
  const open = openOnPath === pathname;
  const setOpen = (value: boolean) => setOpenOnPath(value ? pathname : null);

  // Refresh the assignment count on each navigation (cheap: one small request).
  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/api/assignments?limit=1`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && typeof data?.total === "number") setCount(data.total);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const assignmentsActive = pathname === "/" || pathname.startsWith("/result");

  return (
    <>
      {/* Mobile top bar (below md) */}
      <header className="md:hidden print:hidden sticky top-0 z-30 flex items-center justify-between bg-white/90 backdrop-blur border-b border-gray-100 px-4 py-3">
        <Logo />
        <button
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="p-2 rounded-full hover:bg-gray-100 transition"
        >
          <Menu size={22} />
        </button>
      </header>

      {/* Backdrop for the mobile drawer */}
      {open && (
        <div className="md:hidden fixed inset-0 z-40 bg-black/30" onClick={() => setOpen(false)} aria-hidden="true" />
      )}

      <aside
        className={`print:hidden fixed z-50 top-0 left-0 h-full w-72 bg-white flex flex-col p-6 shadow-lg transition-transform duration-200
          ${open ? "translate-x-0" : "-translate-x-full"}
          md:translate-x-0 md:top-4 md:left-4 md:h-[calc(100vh-2rem)] md:w-64 md:rounded-3xl md:shadow-sm`}
      >
        <div className="flex items-center justify-between mb-8">
          <Logo />
          <button onClick={() => setOpen(false)} aria-label="Close menu" className="md:hidden p-2 rounded-full hover:bg-gray-100">
            <X size={20} />
          </button>
        </div>

        {/* Main Action Button */}
        <Link
          href="/create"
          className="bg-[#1a1a1a] text-white py-3 px-4 rounded-full flex items-center justify-center gap-2 font-medium mb-10 hover:bg-gray-800 transition"
        >
          <Sparkles size={16} />
          <span className="text-sm">Create Assignment</span>
        </Link>

        {/* Navigation: only pages that exist. Groups, Toolkit, Library and Settings
            were placeholders with no pages, so they're hidden until built. */}
        <nav className="flex-1 space-y-2">
          <NavItem href="/" icon={<FileText size={20} />} label="Assignments" active={assignmentsActive} badge={count} />
        </nav>

        {/* School Profile Card */}
        <div className="mt-auto pt-6 border-t border-gray-100">
          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-2xl">
            <div className="w-10 h-10 bg-orange-100 rounded-full flex items-center justify-center overflow-hidden">
              <span className="text-xl" aria-hidden="true">👩‍🏫</span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-semibold text-gray-900 leading-tight truncate">{SCHOOL_NAME}</span>
              <span className="text-xs text-gray-500 truncate">{SCHOOL_LOCATION}</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2">
      <div className="w-8 h-8 rounded-md flex items-center justify-center text-white font-bold pb-1 bg-gradient-to-br from-orange-400 to-red-500">
        ∨
      </div>
      <span className="font-bold text-xl tracking-tight">VedaAI</span>
    </Link>
  );
}

function NavItem({
  href,
  icon,
  label,
  active,
  badge,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  badge?: number | null;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-3 px-4 py-3 rounded-2xl transition group font-medium text-sm
        ${active ? "bg-gray-100 text-gray-900" : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"}`}
    >
      <span className={active ? "text-gray-900" : "text-gray-400 group-hover:text-gray-600"}>{icon}</span>
      <span>{label}</span>
      {typeof badge === "number" && badge > 0 && (
        <span className="ml-auto bg-orange-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">{badge}</span>
      )}
    </Link>
  );
}
