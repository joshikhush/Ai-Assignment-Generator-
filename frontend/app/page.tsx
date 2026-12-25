"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, CalendarDays, ChevronRight, FileText, Loader2, Paperclip, Plus, Trash2 } from "lucide-react";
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

const STATUS_STYLES: Record<AssignmentSummary["status"], { label: string; className: string }> = {
  pending: { label: "Queued", className: "bg-gray-100 text-gray-700" },
  processing: { label: "Generating", className: "bg-orange-100 text-orange-700" },
  completed: { label: "Ready", className: "bg-green-100 text-green-700" },
  failed: { label: "Failed", className: "bg-red-100 text-red-700" },
};

const formatDate = (value: string) => {
  // Due dates are plain YYYY-MM-DD strings; parse as local dates so they don't shift a day.
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

export default function Home() {
  const [assignments, setAssignments] = useState<AssignmentSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const handleDelete = async (id: string, subject: string) => {
    if (!confirm(`Delete "${subject}"? This cannot be undone.`)) return;
    setDeleting(id);
    try {
      const res = await fetch(`${API_URL}/api/assignments/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setAssignments((prev) => prev?.filter((a) => a.id !== id) ?? null);
    } catch {
      alert("Could not delete the assignment. Please try again.");
    } finally {
      setDeleting(null);
    }
  };

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const load = async () => {
      try {
        const res = await fetch(`${API_URL}/api/assignments`);
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (cancelled) return;
        const list: AssignmentSummary[] = Array.isArray(data.assignments) ? data.assignments : [];
        setAssignments(list);
        setError(null);
        // Keep refreshing while any paper is still being generated.
        if (list.some((a) => a.status === "pending" || a.status === "processing")) timer = setTimeout(load, 5000);
      } catch {
        if (!cancelled) setError("Could not load your assignments. Please check your connection and refresh.");
      }
    };

    load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  if (error && !assignments) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 text-center">
        <AlertCircle size={40} className="text-red-400" />
        <p className="text-gray-700 max-w-md">{error}</p>
      </div>
    );
  }

  if (!assignments) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-gray-400" role="status">
        <Loader2 className="animate-spin mr-2" size={20} /> Loading assignments…
      </div>
    );
  }

  if (assignments.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] px-4">
        <div className="w-40 h-40 sm:w-48 sm:h-48 bg-gray-200 rounded-full flex items-center justify-center mb-6">
          <FileText size={56} className="text-gray-400" />
        </div>
        <h2 className="text-2xl font-bold mb-2">No assignments yet</h2>
        <p className="text-gray-500 text-center max-w-md mb-8">
          Create your first assignment to generate a question paper with AI. Choose question types and marks, add
          reference material, and print student or answer-key copies.
        </p>
        <Link href="/create" className="bg-black text-white px-6 py-3 rounded-full font-medium hover:bg-gray-800 transition">
          + Create Your First Assignment
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">Assignments</h1>
          <p className="text-gray-500 text-sm">Newest first</p>
        </div>
        <Link
          href="/create"
          className="flex items-center gap-2 bg-black text-white px-5 py-2.5 rounded-full text-sm font-medium hover:bg-gray-800 transition"
        >
          <Plus size={16} /> New Assignment
        </Link>
      </div>

      <ul className="space-y-3">
        {assignments.map((a) => {
          const status = STATUS_STYLES[a.status] ?? STATUS_STYLES.pending;
          return (
            <li key={a.id} className="relative group">
              <Link
                href={`/result/${a.id}`}
                className="flex items-center gap-4 bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100 hover:border-gray-200 hover:shadow transition"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <p className="font-semibold text-gray-900 truncate">{a.subject}</p>
                    {a.gradeLevel && <span className="text-xs text-gray-500">· {a.gradeLevel}</span>}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                    <span className="flex items-center gap-1">
                      <CalendarDays size={14} /> Due {formatDate(a.dueDate)}
                    </span>
                    <span>
                      {a.totalQuestions} questions · {a.totalMarks} marks
                    </span>
                    {a.referenceFileName && (
                      <span className="flex items-center gap-1 truncate max-w-[200px]">
                        <Paperclip size={14} /> {a.referenceFileName}
                      </span>
                    )}
                    <span>Created {formatDate(a.createdAt)}</span>
                  </div>
                </div>
                <span className={`shrink-0 text-xs font-medium px-2.5 py-1 rounded-full ${status.className}`}>{status.label}</span>
                <ChevronRight size={18} className="shrink-0 text-gray-300" />
              </Link>
              <button
                onClick={() => handleDelete(a.id, a.subject)}
                disabled={deleting === a.id}
                aria-label={`Delete ${a.subject}`}
                className="absolute top-3 right-3 p-2 rounded-full text-gray-300 hover:text-red-500 hover:bg-red-50 transition opacity-0 group-hover:opacity-100 focus:opacity-100 disabled:opacity-50"
              >
                {deleting === a.id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
