"use client";
import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarDays,
  FileText,
  Loader2,
  Paperclip,
  Plus,
  Search,
  Trash2,
  LayoutGrid,
  List,
} from "lucide-react";
import { API_URL } from "@/lib/api";

interface AssignmentSummary {
  id: string;
  subject: string;
  gradeLevel?: string;
  dueDate: string;
  status: "pending" | "processing" | "completed" | "failed";
  totalQuestions: number;
  totalMarks: number;
  referenceFileName?: string;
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
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

const getInitials = (s: string) => s.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();

const TILE_COLORS = ["bg-tile-violet", "bg-tile-mint", "bg-tile-peach", "bg-tile-sky"] as const;

type SortKey = "newest" | "oldest" | "due";
type StatusFilter = "all" | "completed" | "pending" | "processing" | "failed";

export default function AssessmentsPage() {
  const [assignments, setAssignments] = useState<AssignmentSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<SortKey>("newest");
  const [view, setView] = useState<"list" | "grid">("list");

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      try {
        const res = await fetch(`${API_URL}/api/assignments?limit=100`);
        if (!res.ok) throw new Error();
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        const list: AssignmentSummary[] = Array.isArray(data?.assignments) ? data.assignments : [];
        setAssignments(list);
        setError(null);
        if (list.some((a) => a.status === "pending" || a.status === "processing")) timer = setTimeout(load, 5000);
      } catch {
        if (!cancelled) setError("Could not load your assessments.");
      }
    };
    load();
    return () => { cancelled = true; clearTimeout(timer); };
  }, []);

  const handleDelete = async (id: string, subject: string) => {
    if (!confirm(`Delete "${subject}"? This cannot be undone.`)) return;
    setDeleting(id);
    try {
      const res = await fetch(`${API_URL}/api/assignments/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setAssignments((prev) => prev?.filter((a) => a.id !== id) ?? null);
    } catch {
      alert("Could not delete the assessment.");
    } finally {
      setDeleting(null);
    }
  };

  const filtered = useMemo(() => {
    if (!assignments) return null;
    let list = [...assignments];
    if (statusFilter !== "all") list = list.filter((a) => a.status === statusFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((a) => a.subject.toLowerCase().includes(q) || a.gradeLevel?.toLowerCase().includes(q));
    }
    if (sort === "oldest") list.reverse();
    if (sort === "due") list.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return list;
  }, [assignments, statusFilter, search, sort]);

  if (error && !assignments) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 text-center">
        <AlertCircle size={36} className="text-error" />
        <p className="text-sm text-text-secondary">{error}</p>
      </div>
    );
  }

  if (!assignments) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-text-muted">
        <Loader2 className="animate-spin mr-2" size={20} /> Loading...
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="heading text-2xl font-bold text-text">My Papers</h1>
          <p className="text-sm text-text-muted">{assignments.length} assessment{assignments.length !== 1 ? "s" : ""}</p>
        </div>
        <Link href="/create" className="btn-primary inline-flex items-center gap-2">
          <Plus size={16} /> New Paper
        </Link>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" />
          <input type="text" placeholder="Search assessments..." value={search}
            onChange={(e) => setSearch(e.target.value)} className="input-field pl-10" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as StatusFilter)} className="input-field w-auto">
          <option value="all">All Status</option>
          <option value="completed">Ready</option>
          <option value="pending">Queued</option>
          <option value="processing">Generating</option>
          <option value="failed">Failed</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="input-field w-auto">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="due">By due date</option>
        </select>
        <div className="hidden sm:flex rounded-2xl overflow-hidden border border-border bg-white/60">
          <button onClick={() => setView("list")}
            className={`p-2.5 ${view === "list" ? "bg-white text-primary shadow-sm" : "text-text-muted hover:bg-white/80"}`}>
            <List size={16} />
          </button>
          <button onClick={() => setView("grid")}
            className={`p-2.5 ${view === "grid" ? "bg-white text-primary shadow-sm" : "text-text-muted hover:bg-white/80"}`}>
            <LayoutGrid size={16} />
          </button>
        </div>
      </div>

      {/* Empty state */}
      {filtered && filtered.length === 0 && (
        <div className="card p-12 text-center">
          <div className="w-14 h-14 rounded-2xl bg-tile-violet flex items-center justify-center mx-auto mb-4">
            <FileText size={24} className="text-primary" />
          </div>
          <p className="heading text-base font-bold text-text mb-1">
            {search || statusFilter !== "all" ? "No assessments match your filters" : "No assessments yet"}
          </p>
          <p className="text-sm text-text-muted mb-5">
            {search || statusFilter !== "all" ? "Try adjusting your search or filters" : "Create your first AI-powered assessment"}
          </p>
          {!search && statusFilter === "all" && (
            <Link href="/create" className="btn-primary inline-flex items-center gap-2">
              <Plus size={16} /> Create Paper
            </Link>
          )}
        </div>
      )}

      {/* List view */}
      {filtered && filtered.length > 0 && view === "list" && (
        <div className="card p-2">
          {filtered.map((a) => {
            const status = STATUS_MAP[a.status] ?? STATUS_MAP.pending;
            const tileColor = TILE_COLORS[Math.abs(a.subject.charCodeAt(0)) % 4];
            return (
              <div key={a.id} className="group flex items-center gap-4 px-4 py-3.5 rounded-2xl hover:bg-white/60 transition-colors">
                <div className={`w-11 h-11 rounded-2xl ${tileColor} flex items-center justify-center shrink-0`}>
                  <span className="text-xs font-bold text-text-secondary">{getInitials(a.subject)}</span>
                </div>
                <Link href={`/result/${a.id}`} className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-text truncate">{a.subject}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-text-muted mt-0.5">
                    {a.gradeLevel && <span>{a.gradeLevel}</span>}
                    <span className="flex items-center gap-1"><CalendarDays size={12} /> Due {formatDate(a.dueDate)}</span>
                    <span>{a.totalQuestions}Q &middot; {a.totalMarks}M</span>
                    {a.referenceFileName && <span className="flex items-center gap-1 truncate max-w-[160px]"><Paperclip size={12} /> {a.referenceFileName}</span>}
                  </div>
                </Link>
                <span className={`badge ${status.className} shrink-0`}>{status.label}</span>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => handleDelete(a.id, a.subject)} disabled={deleting === a.id} title="Delete"
                    className="p-2 rounded-xl text-text-muted hover:text-error hover:bg-error-light transition-colors disabled:opacity-40">
                    {deleting === a.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Grid view */}
      {filtered && filtered.length > 0 && view === "grid" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((a) => {
            const status = STATUS_MAP[a.status] ?? STATUS_MAP.pending;
            const tileColor = TILE_COLORS[Math.abs(a.subject.charCodeAt(0)) % 4];
            return (
              <div key={a.id} className="card card-hover p-5 group relative">
                <Link href={`/result/${a.id}`} className="block">
                  <div className="flex items-center justify-between mb-4">
                    <div className={`w-11 h-11 rounded-2xl ${tileColor} flex items-center justify-center`}>
                      <span className="text-xs font-bold text-text-secondary">{getInitials(a.subject)}</span>
                    </div>
                    <span className={`badge ${status.className}`}>{status.label}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-text truncate mb-1">{a.subject}</h3>
                  <div className="flex flex-wrap gap-x-3 text-xs text-text-muted">
                    {a.gradeLevel && <span>{a.gradeLevel}</span>}
                    <span>{a.totalQuestions}Q &middot; {a.totalMarks}M</span>
                    <span>Due {formatDate(a.dueDate)}</span>
                  </div>
                </Link>
                <button onClick={() => handleDelete(a.id, a.subject)} disabled={deleting === a.id} title="Delete"
                  className="absolute top-4 right-4 p-2 rounded-xl text-text-muted hover:text-error hover:bg-error-light transition opacity-0 group-hover:opacity-100 disabled:opacity-40">
                  {deleting === a.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
