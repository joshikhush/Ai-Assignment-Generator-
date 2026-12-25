"use client";
import React from "react";
import { UploadCloud, Plus, X, ArrowLeft, Loader2, FileText, Sparkles } from "lucide-react";
import { useAssignmentStore } from "@/store/useAssignmentStore";
import { useRouter } from "next/navigation";
import { API_URL } from "@/lib/api";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ["application/pdf", "text/plain", "image/jpeg", "image/png", "image/webp"];

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

const TYPE_COLORS = ["bg-tile-violet", "bg-tile-mint", "bg-tile-peach", "bg-tile-sky"] as const;
const TYPE_INITIALS: Record<string, string> = {
  "Multiple Choice Questions": "MC",
  "Short Questions": "SQ",
  "Diagram/Graph-Based Questions": "DG",
  "Numerical Problems": "NP",
};

export default function CreateAssignmentForm() {
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const pickFile = (candidate: File | undefined | null) => {
    if (!candidate) return;
    const typeOk = ACCEPTED_TYPES.includes(candidate.type) || /\.(pdf|txt|jpe?g|png|webp)$/i.test(candidate.name);
    if (!typeOk) { setFormError("Unsupported file type. Please choose a PDF, TXT, JPEG, PNG or WEBP file."); return; }
    if (candidate.size > MAX_FILE_BYTES) { setFormError("That file is larger than 10MB."); return; }
    setFormError(null);
    setFile(candidate);
  };

  const clearFile = () => { setFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; };

  const {
    subject, setSubject, gradeLevel, setGradeLevel, dueDate, setDueDate,
    questionTypes, addQuestionType, updateQuestionType, removeQuestionType,
    additionalInfo, setAdditionalInfo, isSubmitting, setIsSubmitting,
  } = useAssignmentStore();

  React.useEffect(() => { setIsSubmitting(false); return () => setIsSubmitting(false); }, [setIsSubmitting]);

  const totalQuestions = questionTypes.reduce((acc, q) => acc + q.count, 0);
  const totalMarks = questionTypes.reduce((acc, q) => acc + q.count * q.marks, 0);

  const handleSubmit = async () => {
    setFormError(null);
    if (!subject.trim()) { setFormError("Please enter the subject or topic."); return; }
    if (!dueDate) { setFormError("Please select a due date."); return; }
    if (totalQuestions === 0) { setFormError("Add at least one question."); return; }

    setIsSubmitting(true);
    try {
      const payload = {
        subject: subject.trim(), gradeLevel: gradeLevel.trim(), dueDate, totalQuestions, totalMarks,
        questionTypes: questionTypes.map(({ type, count, marks }) => ({ type, count, marks })),
        additionalInfo,
      };
      const body = new FormData();
      body.append("payload", JSON.stringify(payload));
      if (file) body.append("file", file);

      const response = await fetch(`${API_URL}/api/assignments/create`, { method: "POST", body });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.message || "Something went wrong.");
      router.push(`/result/${data.assignmentId}`);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Something went wrong.";
      setFormError(message === "Failed to fetch" ? "Could not reach the server." : message);
      setIsSubmitting(false);
    }
  };

  const summaryPanel = (
    <div className="rounded-[28px] p-6 text-white" style={{ background: "#1D1B2E" }}>
      <h3 className="heading text-base font-bold mb-5">Paper summary</h3>

      <div className="space-y-3 mb-5">
        <div className="flex items-center justify-between">
          <span className="text-sm text-white/60">Questions</span>
          <span className="heading text-2xl font-bold text-white">{totalQuestions}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-white/60">Total marks</span>
          <span className="heading text-2xl font-bold" style={{ color: "#FFD166" }}>{totalMarks}</span>
        </div>
      </div>

      {questionTypes.length > 0 && (
        <div className="space-y-1.5 mb-5 pt-4 border-t border-white/10">
          {questionTypes.map((qt) => (
            <div key={qt.id} className="flex items-center justify-between text-xs">
              <span className="text-white/50 truncate mr-2">{qt.type}</span>
              <span className="text-white/70 shrink-0">{qt.count} &times; {qt.marks} = {qt.count * qt.marks}</span>
            </div>
          ))}
        </div>
      )}

      {subject && (
        <div className="pt-3 border-t border-white/10 mb-5">
          <span className="text-xs text-white/40 block mb-0.5">Subject</span>
          <span className="text-sm text-white/80 truncate block">{subject}</span>
        </div>
      )}
      {dueDate && (
        <div className="mb-5">
          <span className="text-xs text-white/40 block mb-0.5">Due date</span>
          <span className="text-sm font-semibold" style={{ color: "#FFD166" }}>{dueDate}</span>
        </div>
      )}

      <button onClick={handleSubmit} disabled={isSubmitting}
        className="w-full py-3.5 rounded-full font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed text-white"
        style={{ background: "linear-gradient(135deg, #6E56FF, #FF8A5C)" }}>
        {isSubmitting ? (
          <><Loader2 size={16} className="animate-spin" /> Generating...</>
        ) : (
          <><Sparkles size={16} /> Generate paper</>
        )}
      </button>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto pb-8">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.push("/")} className="p-2.5 rounded-2xl hover:bg-white/60 transition">
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="heading text-2xl font-bold text-text">Create a new paper</h1>
          <p className="text-sm text-text-muted">Set up an AI-powered assessment for your students</p>
        </div>
      </div>

      {/* Grid: form + summary */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
        {/* Left: form sections */}
        <div className="min-w-0 space-y-5">
          {/* 1. The basics */}
          <div className="card p-7">
            <div className="flex items-center gap-3 mb-4">
              <span className="w-7 h-7 rounded-lg bg-tile-violet flex items-center justify-center text-xs font-bold text-primary">1</span>
              <h2 className="heading text-sm font-bold text-text">The basics</h2>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="subject" className="block text-xs font-medium text-text-secondary mb-1.5">
                  Subject / Topic <span className="text-error">*</span>
                </label>
                <input id="subject" type="text" required maxLength={200} value={subject} onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Class 8 Science — Photosynthesis" className="input-field" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="gradeLevel" className="block text-xs font-medium text-text-secondary mb-1.5">Grade / Class</label>
                  <input id="gradeLevel" type="text" maxLength={50} value={gradeLevel} onChange={(e) => setGradeLevel(e.target.value)}
                    placeholder="e.g. Class 8" className="input-field" />
                </div>
                <div>
                  <label htmlFor="dueDate" className="block text-xs font-medium text-text-secondary mb-1.5">Due Date <span className="text-error">*</span></label>
                  <input id="dueDate" type="date" min={new Date().toISOString().slice(0, 10)} value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)} className="input-field" />
                </div>
              </div>
            </div>
          </div>

          {/* 2. Question mix */}
          <div className="card p-7">
            <div className="flex items-center gap-3 mb-4">
              <span className="w-7 h-7 rounded-lg bg-tile-mint flex items-center justify-center text-xs font-bold text-success">2</span>
              <h2 className="heading text-sm font-bold text-text">Question mix</h2>
            </div>

            <div className="space-y-3">
              {questionTypes.map((qt, i) => {
                const tileColor = TYPE_COLORS[i % TYPE_COLORS.length];
                const initials = TYPE_INITIALS[qt.type] || qt.type.slice(0, 2).toUpperCase();
                return (
                  <div key={qt.id} className="p-3 bg-white rounded-2xl border border-border/50">
                    <div className="flex items-center gap-3 flex-wrap">
                      {/* Line 1: tile + dropdown + remove */}
                      <div className={`w-9 h-9 rounded-xl ${tileColor} flex items-center justify-center shrink-0`}>
                        <span className="text-[10px] font-bold text-text-secondary">{initials}</span>
                      </div>
                      <select value={qt.type} onChange={(e) => updateQuestionType(qt.id, "type", e.target.value)}
                        className="flex-1 min-w-[140px] bg-transparent text-sm font-medium text-text border-0 p-0 focus:ring-0 focus:outline-none cursor-pointer">
                        <option value="Multiple Choice Questions">Multiple Choice Questions</option>
                        <option value="Short Questions">Short Questions</option>
                        <option value="Diagram/Graph-Based Questions">Diagram/Graph-Based</option>
                        <option value="Numerical Problems">Numerical Problems</option>
                      </select>
                      <button type="button" onClick={() => removeQuestionType(qt.id)} aria-label="Remove"
                        className="p-1.5 text-text-muted hover:text-error rounded-xl hover:bg-error-light transition ml-auto">
                        <X size={14} />
                      </button>

                      {/* Line 2 (or same line on wide): steppers */}
                      <div className="flex items-center gap-4 w-full sm:w-auto sm:ml-auto">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[13px] text-text-muted">Questions</span>
                          <div className="flex items-center gap-0.5">
                            <button type="button" onClick={() => updateQuestionType(qt.id, "count", qt.count - 1)}
                              className="w-8 h-8 rounded-xl bg-primary-light text-primary font-semibold text-sm flex items-center justify-center hover:bg-primary-muted transition">−</button>
                            <span className="text-sm font-bold w-6 text-center">{qt.count}</span>
                            <button type="button" onClick={() => updateQuestionType(qt.id, "count", Math.min(qt.count + 1, 50))}
                              className="w-8 h-8 rounded-xl bg-primary-light text-primary font-semibold text-sm flex items-center justify-center hover:bg-primary-muted transition">+</button>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="text-[13px] text-text-muted">Marks</span>
                          <div className="flex items-center gap-0.5">
                            <button type="button" onClick={() => updateQuestionType(qt.id, "marks", qt.marks - 1)}
                              className="w-8 h-8 rounded-xl bg-primary-light text-primary font-semibold text-sm flex items-center justify-center hover:bg-primary-muted transition">−</button>
                            <span className="text-sm font-bold w-6 text-center">{qt.marks}</span>
                            <button type="button" onClick={() => updateQuestionType(qt.id, "marks", Math.min(qt.marks + 1, 20))}
                              className="w-8 h-8 rounded-xl bg-primary-light text-primary font-semibold text-sm flex items-center justify-center hover:bg-primary-muted transition">+</button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <button onClick={addQuestionType} className="mt-4 flex items-center gap-2 text-xs font-semibold text-primary hover:text-primary-hover transition">
              <Plus size={14} /> Add question type
            </button>
          </div>

          {/* 3. Extra help */}
          <div className="card p-7">
            <div className="flex items-center gap-3 mb-4">
              <span className="w-7 h-7 rounded-lg bg-tile-peach flex items-center justify-center text-xs font-bold text-accent-peach">3</span>
              <h2 className="heading text-sm font-bold text-text">Extra help <span className="text-text-muted font-normal text-xs">(optional)</span></h2>
            </div>

            <textarea value={additionalInfo} onChange={(e) => setAdditionalInfo(e.target.value)}
              className="input-field !rounded-2xl !h-auto min-h-[72px] resize-y mb-4"
              placeholder="e.g. Focus on application-based questions, 3-hour exam duration..." />

            <input ref={fileInputRef} id="reference-file" type="file"
              accept=".pdf,.txt,.jpg,.jpeg,.png,.webp,application/pdf,text/plain,image/jpeg,image/png,image/webp"
              className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} />

            {file ? (
              <div className="flex items-center gap-3 p-3 bg-white rounded-2xl border border-border/50">
                <FileText size={16} className="text-primary shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-text truncate">{file.name}</p>
                  <p className="text-xs text-text-muted">{formatSize(file.size)}</p>
                </div>
                <button type="button" onClick={clearFile} className="p-1.5 text-text-muted hover:text-error rounded-xl transition">
                  <X size={14} />
                </button>
              </div>
            ) : (
              <label htmlFor="reference-file"
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => { e.preventDefault(); setIsDragging(false); pickFile(e.dataTransfer.files?.[0]); }}
                className={`flex items-center gap-4 p-4 border border-dashed rounded-2xl cursor-pointer transition
                  ${isDragging ? "border-primary bg-primary-light" : "border-border hover:border-primary/40"}`}>
                <UploadCloud className="text-text-muted shrink-0" size={20} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-text-secondary">Add a chapter or notes</p>
                  <p className="text-xs text-text-muted">PDF, TXT, image, up to 10 MB</p>
                </div>
                <span className="text-xs font-semibold text-primary shrink-0">Browse</span>
              </label>
            )}
          </div>

          {/* Error */}
          {formError && (
            <div role="alert" className="p-4 bg-error-light border border-error/20 rounded-2xl text-sm text-error font-medium">{formError}</div>
          )}

          {/* Mobile submit */}
          <div className="lg:hidden flex items-center justify-between gap-3 pt-2 pb-4">
            <button onClick={() => router.push("/")} className="btn-secondary inline-flex items-center gap-2">
              <ArrowLeft size={16} /> Back
            </button>
            <button onClick={handleSubmit} disabled={isSubmitting}
              className="btn-primary inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
              {isSubmitting ? (
                <><Loader2 size={16} className="animate-spin" /> Generating...</>
              ) : (
                <><Sparkles size={16} /> Generate paper</>
              )}
            </button>
          </div>
        </div>

        {/* Right: summary panel (desktop) */}
        <div className="hidden lg:block">
          <div className="sticky top-6">
            {summaryPanel}
          </div>
        </div>
      </div>

      {/* Mobile summary (below form) */}
      <div className="lg:hidden mt-6">
        {summaryPanel}
      </div>
    </div>
  );
}
