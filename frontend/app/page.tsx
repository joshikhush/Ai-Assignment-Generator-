"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FileText,
  CheckCircle,
  Clock,
  PenLine,
  ArrowRight,
  Loader2,
  TrendingUp,
  CalendarDays,
} from "lucide-react";
import { API_URL } from "@/lib/api";
import { APP_NAME } from "@/lib/config";

interface Stats {
  total: number;
  completed: number;
  upcoming: number;
  drafts: number;
}

interface AssignmentSummary {
  id: string;
  subject: string;
  gradeLevel?: string;
  dueDate: string;
  status: "pending" | "processing" | "completed" | "failed";
  totalQuestions: number;
  totalMarks: number;
  createdAt: string;
}

const STATUS_MAP: Record<string, { label: string; className: string }> = {
  pending: { label: "Queued", className: "bg-tile-peach text-warning" },
  processing: { label: "Generating", className: "bg-primary-light text-primary" },
  completed: { label: "Ready", className: "bg-success-light text-success" },
  failed: { label: "Failed", className: "bg-error-light text-error" },
};

const formatDate = (value: string) => {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

const getInitials = (s: string) => s.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();

const TILE_COLORS = ["bg-tile-violet", "bg-tile-mint", "bg-tile-peach", "bg-tile-sky"] as const;

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [recent, setRecent] = useState<AssignmentSummary[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [statsRes, listRes] = await Promise.all([
          fetch(`${API_URL}/api/assignments/stats`),
          fetch(`${API_URL}/api/assignments?limit=5`),
        ]);
        if (cancelled) return;
        if (statsRes.ok) {
          const data = await statsRes.json().catch(() => null);
          if (data?.stats) setStats(data.stats);
        }
        if (listRes.ok) {
          const data = await listRes.json().catch(() => null);
          setRecent(Array.isArray(data?.assignments) ? data.assignments : []);
        }
      } catch { /* network error */ }
      if (!cancelled) setLoading(false);
    };
    load();
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-text-muted">
        <Loader2 className="animate-spin mr-2" size={20} /> Loading dashboard...
      </div>
    );
  }

  const dueSoon = recent?.filter(a => a.status !== "failed" && a.dueDate) ?? [];

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-text-muted mb-1">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 className="heading text-3xl sm:text-[44px] font-extrabold text-text leading-tight">{getGreeting()} <span className="inline-block">&#128075;</span></h1>
        </div>
      </div>

      {/* Hero banner */}
      <div className="relative overflow-hidden rounded-[32px] p-8 sm:p-10"
        style={{ background: "linear-gradient(120deg, #6E56FF, #8B6CFF 50%, #FF9A6B)" }}>
        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center gap-6">
          <div className="flex-1">
            <h2 className="heading text-2xl sm:text-3xl font-bold text-white mb-2">Create a question paper</h2>
            <p className="text-white/80 text-sm sm:text-base max-w-md mb-5">
              Let AI generate balanced, curriculum-aligned assessments in seconds.
            </p>
            <Link href="/create" className="inline-flex items-center gap-2 bg-white text-primary font-semibold px-6 py-3 rounded-full hover:bg-white/90 transition text-sm shadow-lg shadow-black/10">
              <PenLine size={16} /> Create a paper <ArrowRight size={14} />
            </Link>
          </div>
          <svg className="hidden sm:block w-32 h-32 shrink-0 opacity-80" viewBox="0 0 128 128" fill="none">
            <rect x="20" y="10" width="88" height="108" rx="12" fill="white" fillOpacity="0.15" />
            <rect x="28" y="22" width="52" height="6" rx="3" fill="white" fillOpacity="0.5" />
            <rect x="28" y="34" width="72" height="4" rx="2" fill="white" fillOpacity="0.3" />
            <rect x="28" y="44" width="60" height="4" rx="2" fill="white" fillOpacity="0.3" />
            <rect x="28" y="58" width="52" height="6" rx="3" fill="white" fillOpacity="0.5" />
            <rect x="28" y="70" width="72" height="4" rx="2" fill="white" fillOpacity="0.3" />
            <rect x="28" y="80" width="48" height="4" rx="2" fill="white" fillOpacity="0.3" />
            <rect x="28" y="94" width="40" height="6" rx="3" fill="white" fillOpacity="0.5" />
          </svg>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: FileText, label: "Total Papers", value: stats.total, color: TILE_COLORS[0] },
            { icon: CheckCircle, label: "Completed", value: stats.completed, color: TILE_COLORS[1] },
            { icon: Clock, label: "Upcoming", value: stats.upcoming, color: TILE_COLORS[2] },
            { icon: TrendingUp, label: "In Progress", value: stats.drafts, color: TILE_COLORS[3] },
          ].map((s) => (
            <div key={s.label} className={`stat-card ${s.color}`}>
              <div className="w-10 h-10 rounded-xl bg-white/80 flex items-center justify-center mb-2">
                <s.icon size={18} className="text-text-secondary" />
              </div>
              <span className="heading text-3xl font-bold text-text">{s.value}</span>
              <span className="text-xs text-text-secondary font-medium">{s.label}</span>
            </div>
          ))}
        </div>
      )}

      {/* Recent Assessments */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="heading text-lg font-bold text-text">Recent papers</h2>
          {recent && recent.length > 0 && (
            <Link href="/assessments" className="text-xs text-primary font-semibold hover:underline flex items-center gap-1">
              View all <ArrowRight size={12} />
            </Link>
          )}
        </div>

        {!recent || recent.length === 0 ? (
          <div className="card p-10 text-center">
            <div className="w-14 h-14 rounded-2xl bg-tile-violet flex items-center justify-center mx-auto mb-4">
              <FileText size={24} className="text-primary" />
            </div>
            <p className="heading text-base font-bold text-text mb-1">No papers yet</p>
            <p className="text-sm text-text-muted mb-5">Create your first AI-powered question paper</p>
            <Link href="/create" className="btn-primary inline-flex items-center gap-2">
              <PenLine size={16} /> Create Paper
            </Link>
          </div>
        ) : (
          <div className="card p-2">
            {recent.map((a) => {
              const status = STATUS_MAP[a.status] ?? STATUS_MAP.pending;
              const tileColor = TILE_COLORS[Math.abs(a.subject.charCodeAt(0)) % 4];
              return (
                <Link key={a.id} href={`/result/${a.id}`}
                  className="flex items-center gap-4 px-4 py-3.5 rounded-2xl hover:bg-white/60 transition-colors">
                  <div className={`w-11 h-11 rounded-2xl ${tileColor} flex items-center justify-center shrink-0`}>
                    <span className="text-xs font-bold text-text-secondary">{getInitials(a.subject)}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-text truncate">{a.subject}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-text-muted mt-0.5">
                      {a.gradeLevel && <span>{a.gradeLevel}</span>}
                      <span>{a.totalQuestions}Q &middot; {a.totalMarks}M</span>
                      <span>Due {formatDate(a.dueDate)}</span>
                    </div>
                  </div>
                  <span className={`badge ${status.className}`}>{status.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Due soon dark panel */}
      {dueSoon.length > 0 && (
        <div className="rounded-[28px] p-6 sm:p-8" style={{ background: "#1D1B2E" }}>
          <h2 className="heading text-lg font-bold text-white mb-5 flex items-center gap-2">
            <CalendarDays size={18} className="text-accent-yellow" /> Due soon
          </h2>
          <div className="flex flex-wrap gap-3">
            {dueSoon.slice(0, 6).map((a) => (
              <Link key={a.id} href={`/result/${a.id}`}
                className="flex items-center gap-3 px-4 py-3 rounded-2xl transition-colors hover:bg-white/5"
                style={{ background: "#2A2740" }}>
                <span className="text-sm font-bold" style={{ color: "#FFD166" }}>{formatDate(a.dueDate)}</span>
                <span className="text-sm text-white/80 truncate max-w-[180px]">{a.subject}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
