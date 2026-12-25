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
  Copy,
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
  pending: { label: "Queued", className: "bg-warning-light text-amber-700" },
  processing: { label: "Generating", className: "bg-primary-light text-primary" },
  completed: { label: "Ready", className: "bg-success-light text-emerald-700" },
  failed: { label: "Failed", className: "bg-error-light text-error" },
};

const formatDate = (value: string) => {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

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
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-semibold text-text">My Assessments</h1>
          <p className="text-sm text-text-muted">{assignments.length} assessment{assignments.length !== 1 ? "s" : ""}</p>
        </div>
        <Link href="/create" className="btn-primary inline-flex items-center gap-2">
          <Plus size={16} /> New Assessment
        </Link>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            placeholder="Search assessments..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-9"
          />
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
        <div className="hidden sm:flex border border-border rounded-lg overflow-hidden">
          <button onClick={() => setView("list")} className={`p-2 ${view === "list" ? "bg-primary-light text-primary" : "text-text-muted hover:bg-surface-hover"}`}>
            <List size={16} />
          </button>
          <button onClick={() => setView("grid")} className={`p-2 ${view === "grid" ? "bg-primary-light text-primary" : "text-text-muted hover:bg-surface-hover"}`}>
            <LayoutGrid size={16} />
          </button>
        </div>
      </div>

      {/* Empty state */}
      {filtered && filtered.length === 0 && (
        <div className="card p-12 text-center">
          <div className="w-14 h-14 rounded-xl bg-bg flex items-center justify-center mx-auto mb-4">
            <FileText size={24} className="text-text-muted" />
          </div>
          <p className="text-sm font-medium text-text mb-1">
            {search || statusFilter !== "all" ? "No assessments match your filters" : "No assessments yet"}
          </p>
          <p className="text-xs text-text-muted mb-5">
            {search || statusFilter !== "all" ? "Try adjusting your search or filters" : "Create your first AI-powered assessment"}
          </p>
          {!search && statusFilter === "all" && (
            <Link href="/create" className="btn-primary inline-flex items-center gap-2">
              <Plus size={16} /> Create Assessment
            </Link>
          )}
        </div>
      )}

      {/* List view */}
      {filtered && filtered.length > 0 && view === "list" && (
        <div className="card divide-y divide-border">
          {filtered.map((a) => {
            const status = STATUS_MAP[a.status] ?? STATUS_MAP.pending;
            return (
              <div key={a.id} className="group flex items-center gap-4 px-4 py-3.5 hover:bg-surface-hover transition-colors first:rounded-t-xl last:rounded-b-xl">
                <Link href={`/result/${a.id}`} className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-text truncate">{a.subject}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-text-muted mt-0.5">
                    {a.gradeLevel && <span>{a.gradeLevel}</span>}
                    <span className="flex items-center gap-1"><CalendarDays size={12} /> Due {formatDate(a.dueDate)}</span>
                    <span>{a.totalQuestions}Q · {a.totalMarks}M</span>
                    {a.referenceFileName && <span className="flex items-center gap-1 truncate max-w-[160px]"><Paperclip size={12} /> {a.referenceFileName}</span>}
                  </div>
                </Link>
                <span className={`badge ${status.className} shrink-0`}>{status.label}</span>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => handleDelete(a.id, a.subject)}
                    disabled={deleting === a.id}
                    title="Delete"
                    className="p-1.5 rounded-md text-text-muted hover:text-error hover:bg-error-light transition-colors disabled:opacity-40"
                  >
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
            return (
              <div key={a.id} className="card p-4 group relative hover:border-primary/20 transition-colors">
                <Link href={`/result/${a.id}`} className="block">
                  <div className="flex items-center justify-between mb-3">
                    <span className={`badge ${status.className}`}>{status.label}</span>
                    <span className="text-xs text-text-muted">{formatDate(a.createdAt)}</span>
                  </div>
                  <h3 className="text-sm font-medium text-text truncate mb-1">{a.subject}</h3>
                  <div className="flex flex-wrap gap-x-3 text-xs text-text-muted">
                    {a.gradeLevel && <span>{a.gradeLevel}</span>}
                    <span>{a.totalQuestions}Q · {a.totalMarks}M</span>
                    <span>Due {formatDate(a.dueDate)}</span>
                  </div>
                </Link>
                <button
                  onClick={() => handleDelete(a.id, a.subject)}
                  disabled={deleting === a.id}
                  title="Delete"
                  className="absolute top-3 right-3 p-1.5 rounded-md text-text-muted hover:text-error hover:bg-error-light transition opacity-0 group-hover:opacity-100 disabled:opacity-40"
                >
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
