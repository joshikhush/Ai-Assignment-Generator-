"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FileText,
  CheckCircle,
  Clock,
  PenLine,
  Plus,
  BookOpen,
  Upload,
  LayoutTemplate,
  CalendarDays,
  ArrowRight,
  Loader2,
  TrendingUp,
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
  pending: { label: "Queued", className: "bg-warning-light text-amber-700" },
  processing: { label: "Generating", className: "bg-primary-light text-primary" },
  completed: { label: "Ready", className: "bg-success-light text-emerald-700" },
  failed: { label: "Failed", className: "bg-error-light text-error" },
};

const formatDate = (value: string) => {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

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
      } catch { /* network error, show empty state */ }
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

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Welcome */}
      <div>
        <h1 className="text-2xl font-semibold text-text">Welcome to {APP_NAME}</h1>
        <p className="text-text-secondary text-sm mt-1">Create smarter assessments. Teach better.</p>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={FileText} label="Total Assessments" value={stats.total} color="text-primary" bg="bg-primary-light" />
          <StatCard icon={CheckCircle} label="Completed" value={stats.completed} color="text-emerald-600" bg="bg-success-light" />
          <StatCard icon={CalendarDays} label="Upcoming" value={stats.upcoming} color="text-amber-600" bg="bg-warning-light" />
          <StatCard icon={TrendingUp} label="In Progress" value={stats.drafts} color="text-primary" bg="bg-primary-light" />
        </div>
      )}

      {/* Quick Actions */}
      <div>
        <h2 className="text-sm font-semibold text-text mb-3">Quick Actions</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <QuickAction href="/create" icon={PenLine} label="New Assessment" description="Generate with AI" />
          <QuickAction href="/question-bank" icon={BookOpen} label="Question Bank" description="Coming soon" disabled />
          <QuickAction href="/materials" icon={Upload} label="Study Materials" description="Coming soon" disabled />
          <QuickAction href="/templates" icon={LayoutTemplate} label="Templates" description="Coming soon" disabled />
        </div>
      </div>

      {/* Recent Assessments */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-text">Recent Assessments</h2>
          {recent && recent.length > 0 && (
            <Link href="/assessments" className="text-xs text-primary font-medium hover:underline flex items-center gap-1">
              View all <ArrowRight size={12} />
            </Link>
          )}
        </div>

        {!recent || recent.length === 0 ? (
          <div className="card p-10 text-center">
            <div className="w-12 h-12 rounded-xl bg-bg flex items-center justify-center mx-auto mb-3">
              <FileText size={22} className="text-text-muted" />
            </div>
            <p className="text-sm font-medium text-text mb-1">No assessments yet</p>
            <p className="text-xs text-text-muted mb-4">Create your first AI-powered assessment</p>
            <Link href="/create" className="btn-primary inline-flex items-center gap-2">
              <Plus size={16} /> Create Assessment
            </Link>
          </div>
        ) : (
          <div className="card divide-y divide-border">
            {recent.map((a) => {
              const status = STATUS_MAP[a.status] ?? STATUS_MAP.pending;
              return (
                <Link
                  key={a.id}
                  href={`/result/${a.id}`}
                  className="flex items-center gap-4 px-4 py-3.5 hover:bg-surface-hover transition-colors first:rounded-t-xl last:rounded-b-xl"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-text truncate">{a.subject}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-text-muted mt-0.5">
                      {a.gradeLevel && <span>{a.gradeLevel}</span>}
                      <span>{a.totalQuestions}Q · {a.totalMarks}M</span>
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
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color, bg }: { icon: React.ElementType; label: string; value: number; color: string; bg: string }) {
  return (
    <div className="stat-card">
      <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center mb-2`}>
        <Icon size={18} className={color} />
      </div>
      <span className="text-2xl font-semibold text-text">{value}</span>
      <span className="text-xs text-text-muted">{label}</span>
    </div>
  );
}

function QuickAction({ href, icon: Icon, label, description, disabled }: { href: string; icon: React.ElementType; label: string; description: string; disabled?: boolean }) {
  const inner = (
    <div className={`card p-4 flex items-start gap-3 transition-colors ${disabled ? "opacity-50 cursor-default" : "hover:border-primary/30 hover:bg-surface-hover cursor-pointer"}`}>
      <div className="w-9 h-9 rounded-lg bg-primary-light flex items-center justify-center shrink-0">
        <Icon size={16} className="text-primary" />
      </div>
      <div>
        <p className="text-sm font-medium text-text">{label}</p>
        <p className="text-xs text-text-muted">{description}</p>
      </div>
    </div>
  );
  if (disabled) return inner;
  return <Link href={href}>{inner}</Link>;
}
