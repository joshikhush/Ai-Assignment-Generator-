"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  PenLine,
  FileText,
  BookOpen,
  FolderOpen,
  LayoutTemplate,
  BarChart3,
  Settings,
  HelpCircle,
  Menu,
  X,
} from "lucide-react";
import { API_URL } from "@/lib/api";
import { APP_NAME, SCHOOL_NAME, SCHOOL_LOCATION } from "@/lib/config";

const NAV_ITEMS = [
  { href: "/", icon: LayoutDashboard, label: "Overview" },
  { href: "/create", icon: PenLine, label: "Create Paper" },
  { href: "/assessments", icon: FileText, label: "My Papers" },
  { href: "/question-bank", icon: BookOpen, label: "Question Bank", soon: true },
  { href: "/materials", icon: FolderOpen, label: "Study Materials", soon: true },
  { href: "/templates", icon: LayoutTemplate, label: "Templates", soon: true },
  { href: "/analytics", icon: BarChart3, label: "Analytics", soon: true },
];

const BOTTOM_ITEMS = [
  { href: "/settings", icon: Settings, label: "Settings", soon: true },
  { href: "/help", icon: HelpCircle, label: "Help & Support", soon: true },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [openOnPath, setOpenOnPath] = useState<string | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const open = openOnPath === pathname;
  const setOpen = (value: boolean) => setOpenOnPath(value ? pathname : null);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/api/assignments?limit=1`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && typeof data?.total === "number") setCount(data.total);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [pathname]);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  return (
    <>
      {/* Mobile top bar */}
      <header className="md:hidden print:hidden fixed top-0 left-0 right-0 z-30 flex items-center justify-between px-4 py-3"
        style={{ background: "rgba(246,244,241,0.8)", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)" }}>
        <LogoFull />
        <button onClick={() => setOpen(true)} aria-label="Open menu"
          className="p-2 rounded-xl hover:bg-white/60 transition">
          <Menu size={20} />
        </button>
      </header>
      {/* Mobile spacer */}
      <div className="h-14 md:hidden print:hidden" />

      {/* Mobile backdrop */}
      {open && <div className="md:hidden fixed inset-0 z-40 bg-black/20 backdrop-blur-sm" onClick={() => setOpen(false)} />}

      <aside
        className={`print:hidden fixed z-50 top-4 left-4 bottom-4 glass flex flex-col transition-all duration-200 w-[280px]
          ${open ? "translate-x-0" : "-translate-x-[320px]"}
          md:translate-x-0 md:sticky md:top-0 md:h-[calc(100vh-3rem)] md:shrink-0`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-6 pb-4">
          <LogoFull />
          <button onClick={() => setOpen(false)} aria-label="Close menu"
            className="md:hidden p-1.5 rounded-xl hover:bg-white/60">
            <X size={18} />
          </button>
        </div>

        {/* Main nav */}
        <nav className="flex-1 overflow-y-auto py-2 px-3 space-y-1">
          {NAV_ITEMS.map((item) => (
            <NavItem key={item.href} {...item} active={isActive(item.href)}
              badge={item.href === "/assessments" ? count : undefined} />
          ))}
        </nav>

        {/* Bottom section */}
        <div className="border-t border-white/60 py-3 px-3 space-y-1">
          {BOTTOM_ITEMS.map((item) => (
            <NavItem key={item.href} {...item} active={isActive(item.href)} />
          ))}

          {/* School card */}
          <div className="mt-3 flex items-center gap-3 p-3 rounded-2xl bg-tile-peach/50">
            <div className="w-10 h-10 rounded-xl bg-accent-peach/20 flex items-center justify-center shrink-0">
              <span className="text-sm font-bold text-accent-peach">
                {SCHOOL_NAME.split(" ").map(w => w[0]).join("").slice(0, 2)}
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-text truncate">{SCHOOL_NAME}</p>
              <p className="text-[11px] text-text-muted truncate">{SCHOOL_LOCATION}</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

function LogoFull() {
  return (
    <Link href="/" className="flex items-center gap-3">
      <div className="w-12 h-12 rounded-[15px] flex items-center justify-center shrink-0"
        style={{ background: "linear-gradient(135deg, #6E56FF, #FF8A5C)" }}>
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
          <path d="M4 4h14v3H4V4zm0 5.5h10v3H4V9.5zm0 5.5h14v3H4V15z" fill="white" />
        </svg>
      </div>
      <div>
        <span className="heading text-[22px] font-extrabold tracking-tight text-text block leading-tight">{APP_NAME}</span>
        <span className="text-[11px] text-text-muted leading-tight">Smart question papers</span>
      </div>
    </Link>
  );
}

function NavItem({
  href, icon: Icon, label, active, badge, soon,
}: {
  href: string; icon: React.ElementType; label: string; active?: boolean; badge?: number | null; soon?: boolean;
}) {
  const content = (
    <>
      <Icon size={18} className={`shrink-0 ${active ? "text-primary" : "text-text-muted group-hover:text-text-secondary"}`} />
      <span className="flex-1 truncate">{label}</span>
      {soon && <span className="text-[10px] text-text-muted">Soon</span>}
      {typeof badge === "number" && badge > 0 && (
        <span className="text-[10px] font-bold text-white bg-primary px-2 py-0.5 rounded-full min-w-[22px] text-center">{badge}</span>
      )}
    </>
  );

  const className = `group flex items-center gap-3 px-4 h-12 rounded-[14px] text-[13px] font-medium transition-all
    ${active ? "bg-white text-text shadow-sm shadow-primary/5" : "text-text-secondary hover:bg-white/50 hover:text-text"}
    ${soon ? "opacity-50 cursor-default" : ""}`;

  if (soon) return <div className={className} title={`${label} — Coming soon`}>{content}</div>;
  return <Link href={href} className={className}>{content}</Link>;
}
