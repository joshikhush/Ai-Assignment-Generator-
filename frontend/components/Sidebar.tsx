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
  ChevronLeft,
} from "lucide-react";
import { API_URL } from "@/lib/api";
import { APP_NAME, SCHOOL_NAME, SCHOOL_LOCATION } from "@/lib/config";

const NAV_ITEMS = [
  { href: "/", icon: LayoutDashboard, label: "Overview" },
  { href: "/create", icon: PenLine, label: "Create Assessment" },
  { href: "/assessments", icon: FileText, label: "My Assessments" },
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
  const [collapsed, setCollapsed] = useState(false);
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
      <header className="md:hidden print:hidden sticky top-0 z-30 flex items-center justify-between bg-surface/90 backdrop-blur border-b border-border px-4 py-3">
        <Logo />
        <button onClick={() => setOpen(true)} aria-label="Open menu" className="p-2 rounded-lg hover:bg-surface-hover transition">
          <Menu size={20} />
        </button>
      </header>

      {/* Mobile backdrop */}
      {open && <div className="md:hidden fixed inset-0 z-40 bg-black/20 backdrop-blur-sm" onClick={() => setOpen(false)} />}

      <aside
        className={`print:hidden fixed z-50 top-0 left-0 h-full bg-surface border-r border-border flex flex-col transition-all duration-200
          ${open ? "translate-x-0 w-[260px]" : "-translate-x-full w-[260px]"}
          md:translate-x-0 md:top-0 md:h-screen
          ${collapsed ? "md:w-[68px]" : "md:w-[260px]"}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 h-14 border-b border-border shrink-0">
          {!collapsed && <Logo />}
          {collapsed && <LogoMark />}
          <button onClick={() => setOpen(false)} aria-label="Close menu" className="md:hidden p-1.5 rounded-lg hover:bg-surface-hover">
            <X size={18} />
          </button>
          <button onClick={() => setCollapsed(!collapsed)} className="hidden md:flex p-1.5 rounded-lg hover:bg-surface-hover text-text-muted">
            <ChevronLeft size={16} className={`transition-transform ${collapsed ? "rotate-180" : ""}`} />
          </button>
        </div>

        {/* Main nav */}
        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5">
          {NAV_ITEMS.map((item) => (
            <NavItem key={item.href} {...item} active={isActive(item.href)} collapsed={collapsed} badge={item.href === "/assessments" ? count : undefined} />
          ))}
        </nav>

        {/* Bottom section */}
        <div className="border-t border-border py-3 px-2.5 space-y-0.5">
          {BOTTOM_ITEMS.map((item) => (
            <NavItem key={item.href} {...item} active={isActive(item.href)} collapsed={collapsed} />
          ))}

          {/* School card */}
          {!collapsed && (
            <div className="mt-3 p-3 bg-bg rounded-lg">
              <p className="text-xs font-semibold text-text truncate">{SCHOOL_NAME}</p>
              <p className="text-xs text-text-muted truncate">{SCHOOL_LOCATION}</p>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <LogoMark />
      <span className="font-semibold text-base tracking-tight text-text">{APP_NAME}</span>
    </Link>
  );
}

function LogoMark() {
  return (
    <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center shrink-0">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 3h10v2H3V3zm0 4h7v2H3V7zm0 4h10v2H3v-2z" fill="white" /></svg>
    </div>
  );
}

function NavItem({
  href, icon: Icon, label, active, collapsed, badge, soon,
}: {
  href: string; icon: React.ElementType; label: string; active?: boolean; collapsed?: boolean; badge?: number | null; soon?: boolean;
}) {
  const content = (
    <>
      <Icon size={18} className={`shrink-0 ${active ? "text-primary" : "text-text-muted group-hover:text-text-secondary"}`} />
      {!collapsed && (
        <>
          <span className="flex-1 truncate">{label}</span>
          {soon && <span className="text-[10px] text-text-muted bg-bg px-1.5 py-0.5 rounded">Soon</span>}
          {typeof badge === "number" && badge > 0 && (
            <span className="text-[10px] font-semibold text-white bg-primary px-1.5 py-0.5 rounded-full min-w-[20px] text-center">{badge}</span>
          )}
        </>
      )}
    </>
  );

  const className = `group flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors
    ${active ? "bg-primary-light text-primary" : "text-text-secondary hover:bg-surface-hover hover:text-text"}
    ${collapsed ? "justify-center" : ""}`;

  if (soon) {
    return <div className={`${className} opacity-60 cursor-default`} title={`${label} — Coming soon`}>{content}</div>;
  }

  return <Link href={href} className={className}>{content}</Link>;
}
