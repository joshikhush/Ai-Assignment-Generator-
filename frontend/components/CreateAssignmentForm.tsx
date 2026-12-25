"use client";
import React from "react";
import { UploadCloud, Plus, X, ArrowRight, ArrowLeft, Loader2, FileText, Sparkles } from "lucide-react";
import { useAssignmentStore } from "@/store/useAssignmentStore";
import { useRouter } from "next/navigation";
import { API_URL } from "@/lib/api";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ["application/pdf", "text/plain", "image/jpeg", "image/png", "image/webp"];

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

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

  return (
    <div className="max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.push("/")} className="p-2 rounded-lg hover:bg-surface-hover transition">
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-xl font-semibold text-text">Create Assessment</h1>
          <p className="text-sm text-text-muted">Set up a new AI-powered assessment for your students</p>
        </div>
      </div>

      <div className="space-y-6">
        {/* Basic Details Card */}
        <div className="card p-5 sm:p-6 space-y-5">
          <h2 className="text-sm font-semibold text-text">Assessment Details</h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="subject" className="block text-xs font-medium text-text-secondary mb-1.5">
                Subject / Topic <span className="text-error">*</span>
              </label>
              <input id="subject" type="text" required maxLength={200} value={subject} onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Class 8 Science — Photosynthesis" className="input-field" />
            </div>
            <div>
              <label htmlFor="gradeLevel" className="block text-xs font-medium text-text-secondary mb-1.5">Grade / Class</label>
              <input id="gradeLevel" type="text" maxLength={50} value={gradeLevel} onChange={(e) => setGradeLevel(e.target.value)}
                placeholder="e.g. Class 8" className="input-field" />
            </div>
          </div>

          <div>
            <label htmlFor="dueDate" className="block text-xs font-medium text-text-secondary mb-1.5">Due Date <span className="text-error">*</span></label>
            <input id="dueDate" type="date" min={new Date().toISOString().slice(0, 10)} value={dueDate}
              onChange={(e) => setDueDate(e.target.value)} className="input-field max-w-xs" />
          </div>
        </div>

        {/* Question Types Card */}
        <div className="card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-text">Question Types</h2>
            <div className="text-xs text-text-muted">
              {totalQuestions} questions · {totalMarks} marks
            </div>
          </div>

          <div className="space-y-2.5">
            {questionTypes.map((qt) => (
              <div key={qt.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-3 p-3 bg-bg rounded-lg">
                <select value={qt.type} onChange={(e) => updateQuestionType(qt.id, "type", e.target.value)}
                  className="flex-1 min-w-0 input-field bg-surface">
                  <option value="Multiple Choice Questions">Multiple Choice Questions</option>
                  <option value="Short Questions">Short Questions</option>
                  <option value="Diagram/Graph-Based Questions">Diagram/Graph-Based</option>
                  <option value="Numerical Problems">Numerical Problems</option>
                </select>

                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-text-muted uppercase tracking-wide sm:hidden">Qty</span>
                    <div className="flex items-center border border-border rounded-md bg-surface">
                      <button type="button" onClick={() => updateQuestionType(qt.id, "count", qt.count - 1)}
                        className="px-2 py-1.5 text-text-muted hover:text-text text-sm font-medium">−</button>
                      <span className="text-sm font-medium w-6 text-center">{qt.count}</span>
                      <button type="button" onClick={() => updateQuestionType(qt.id, "count", Math.min(qt.count + 1, 50))}
                        className="px-2 py-1.5 text-text-muted hover:text-text text-sm font-medium">+</button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-text-muted uppercase tracking-wide sm:hidden">Marks</span>
                    <div className="flex items-center border border-border rounded-md bg-surface">
                      <button type="button" onClick={() => updateQuestionType(qt.id, "marks", qt.marks - 1)}
                        className="px-2 py-1.5 text-text-muted hover:text-text text-sm font-medium">−</button>
                      <span className="text-sm font-medium w-6 text-center">{qt.marks}</span>
                      <button type="button" onClick={() => updateQuestionType(qt.id, "marks", Math.min(qt.marks + 1, 20))}
                        className="px-2 py-1.5 text-text-muted hover:text-text text-sm font-medium">+</button>
                    </div>
                  </div>

                  <button type="button" onClick={() => removeQuestionType(qt.id)} aria-label="Remove"
                    className="p-1.5 text-text-muted hover:text-error rounded-md hover:bg-error-light transition">
                    <X size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button onClick={addQuestionType} className="flex items-center gap-2 text-xs font-medium text-primary hover:text-primary-hover transition">
            <Plus size={14} /> Add question type
          </button>
        </div>

        {/* Reference Upload Card */}
        <div className="card p-5 sm:p-6 space-y-4">
          <h2 className="text-sm font-semibold text-text">Reference Material <span className="text-text-muted font-normal">(optional)</span></h2>
          <input ref={fileInputRef} id="reference-file" type="file"
            accept=".pdf,.txt,.jpg,.jpeg,.png,.webp,application/pdf,text/plain,image/jpeg,image/png,image/webp"
            className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} />

          {file ? (
            <div className="flex items-center gap-3 p-3 bg-bg rounded-lg">
              <FileText size={18} className="text-primary shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-text truncate">{file.name}</p>
                <p className="text-xs text-text-muted">{formatSize(file.size)}</p>
              </div>
              <button type="button" onClick={clearFile} className="p-1.5 text-text-muted hover:text-error rounded-md transition">
                <X size={14} />
              </button>
            </div>
          ) : (
            <label htmlFor="reference-file"
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => { e.preventDefault(); setIsDragging(false); pickFile(e.dataTransfer.files?.[0]); }}
              className={`border border-dashed rounded-lg p-6 flex flex-col items-center text-center cursor-pointer transition
                ${isDragging ? "border-primary bg-primary-light" : "border-border hover:border-text-muted hover:bg-surface-hover"}`}>
              <UploadCloud className="text-text-muted mb-2" size={24} />
              <p className="text-sm text-text-secondary mb-1">Drop a file here or click to browse</p>
              <p className="text-xs text-text-muted">PDF, TXT, JPEG, PNG, WEBP · up to 10MB</p>
            </label>
          )}
        </div>

        {/* Additional Info Card */}
        <div className="card p-5 sm:p-6 space-y-4">
          <h2 className="text-sm font-semibold text-text">Additional Instructions <span className="text-text-muted font-normal">(optional)</span></h2>
          <textarea value={additionalInfo} onChange={(e) => setAdditionalInfo(e.target.value)}
            className="input-field min-h-[80px] resize-y"
            placeholder="e.g. Focus on application-based questions, 3-hour exam duration..." />
        </div>

        {/* Error */}
        {formError && (
          <div role="alert" className="p-3.5 bg-error-light border border-red-200 rounded-lg text-sm text-error">{formError}</div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-between gap-3 pt-2 pb-4">
          <button onClick={() => router.push("/")} className="btn-secondary inline-flex items-center gap-2">
            <ArrowLeft size={16} /> Back
          </button>
          <button onClick={handleSubmit} disabled={isSubmitting}
            className="btn-primary inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
            {isSubmitting ? (
              <><Loader2 size={16} className="animate-spin" /> Generating...</>
            ) : (
              <><Sparkles size={16} /> Generate Assessment</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
