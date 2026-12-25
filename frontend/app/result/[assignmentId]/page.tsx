"use client";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { useParams, useRouter } from "next/navigation";
import { io } from "socket.io-client";
import { CheckCircle, Loader2, ArrowLeft, AlertCircle, Printer, KeyRound, Plus } from "lucide-react";
import { useAssignmentStore } from "@/store/useAssignmentStore";
import { API_URL, parsePaper, type Question } from "@/lib/api";

const BAD_SHAPE_MESSAGE = "The generated paper came back in an unexpected format. Please try creating it again.";

interface PaperMeta {
  subject?: string;
  dueDate?: string;
  totalMarks?: number;
  totalQuestions?: number;
}

export default function ResultPage() {
  const params = useParams();
  const router = useRouter();
  const assignmentId = params.assignmentId as string;
  const resetForm = useAssignmentStore((state) => state.resetForm);

  const [status, setStatus] = useState<"waiting" | "completed" | "failed">("waiting");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [meta, setMeta] = useState<PaperMeta>({});
  const [printMode, setPrintMode] = useState<"student" | "answers">("answers");

  const handlePrint = (mode: "student" | "answers") => {
    flushSync(() => setPrintMode(mode));
    window.print();
  };

  useEffect(() => {
    if (!assignmentId) return;
    let isDone = false;

    const finishWithPaper = (raw: unknown) => {
      if (isDone) return;
      isDone = true;
      cleanup();
      const parsed = parsePaper(raw);
      if (parsed) { setQuestions(parsed); setStatus("completed"); }
      else { setErrorMessage(BAD_SHAPE_MESSAGE); setStatus("failed"); }
    };

    const finishWithError = (message?: string) => {
      if (isDone) return;
      isDone = true;
      cleanup();
      setErrorMessage(message || "Generation failed.");
      setStatus("failed");
    };

    const socket = io(API_URL, { transports: ["websocket", "polling"] });
    socket.on("connect", () => socket.emit("join-assignment", assignmentId));
    socket.on("assignment-completed", (data: { generatedPaper?: unknown }) => finishWithPaper(data?.generatedPaper));
    socket.on("assignment:failed", (data: { error?: string }) => finishWithError(data?.error));

    const poll = async () => {
      if (isDone) return;
      try {
        const res = await fetch(`${API_URL}/api/assignments/${assignmentId}/status`);
        if (res.status === 404) return finishWithError("Assignment not found.");
        if (!res.ok) return;
        const data = await res.json();
        setMeta({ subject: data.subject, dueDate: data.dueDate, totalMarks: data.totalMarks, totalQuestions: data.totalQuestions });
        if (data.status === "completed") finishWithPaper(data.generatedPaper);
        else if (data.status === "failed") finishWithError(data.generatedPaper?.error);
      } catch { /* retry next tick */ }
    };
    poll();
    const pollInterval = setInterval(poll, 3000);

    function cleanup() { clearInterval(pollInterval); socket.disconnect(); }
    return () => { isDone = true; cleanup(); };
  }, [assignmentId]);

  const handleCreateAnother = () => { resetForm(); router.push("/create"); };

  return (
    <div className="max-w-4xl mx-auto print:max-w-none print:p-0">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6 no-print">
        <button onClick={() => router.push("/assessments")} className="p-2 rounded-lg hover:bg-surface-hover transition">
          <ArrowLeft size={18} />
        </button>
        <h1 className="text-xl font-semibold text-text">Assessment Result</h1>
      </div>

      {/* Waiting */}
      {status === "waiting" && (
        <div className="card p-10 sm:p-16 flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-2xl bg-primary-light flex items-center justify-center mb-5">
            <Loader2 size={28} className="text-primary animate-spin" />
          </div>
          <h2 className="text-lg font-semibold text-text mb-2">Generating your assessment...</h2>
          <p className="text-sm text-text-muted max-w-md">
            AI is crafting your questions. This usually takes 10–30 seconds. The page updates automatically.
          </p>
          <div className="flex gap-1.5 mt-5">
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "0ms" }} />
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "150ms" }} />
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "300ms" }} />
          </div>
        </div>
      )}

      {/* Failed */}
      {status === "failed" && (
        <div className="card p-10 sm:p-16 flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-2xl bg-error-light flex items-center justify-center mb-5">
            <AlertCircle size={28} className="text-error" />
          </div>
          <h2 className="text-lg font-semibold text-text mb-2">Generation Failed</h2>
          <div className="text-sm text-error bg-error-light p-3 rounded-lg border border-red-200 max-w-xl text-left break-words whitespace-pre-wrap max-h-40 overflow-y-auto mb-5">
            {errorMessage || "Something went wrong. Please try again."}
          </div>
          <button onClick={handleCreateAnother} className="btn-primary">Try Again</button>
        </div>
      )}

      {/* Completed */}
      {status === "completed" && (
        <div>
          {/* Success banner */}
          <div className="flex items-center gap-3 p-3.5 bg-success-light border border-emerald-200 rounded-lg mb-6 no-print">
            <CheckCircle size={18} className="text-success shrink-0" />
            <p className="text-sm font-medium text-emerald-800">Your assessment is ready!</p>
          </div>

          {/* Paper header */}
          <div className="mb-6 pb-4 border-b border-border">
            <h2 className="text-xl font-semibold text-text">{meta.subject || "Question Paper"}</h2>
            <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm text-text-secondary">
              {meta.dueDate && <span>Due: {meta.dueDate}</span>}
              <span>Questions: {questions.length}</span>
              <span>Total marks: {meta.totalMarks ?? questions.reduce((sum, q) => sum + q.marks, 0)}</span>
              <span className="hidden print:inline">{printMode === "answers" ? "Answer key" : "Student copy"}</span>
            </div>
            {printMode === "student" && (
              <div className="hidden print:flex gap-8 mt-6 text-sm">
                <span>Name: ______________________________</span>
                <span>Roll no.: __________</span>
              </div>
            )}
          </div>

          {/* Questions */}
          <div className="space-y-3 print:space-y-2">
            {questions.map((q, index) => (
              <div key={index} className="card p-4 sm:p-5 print:shadow-none print:border-0 print:rounded-none print:p-0 print:pb-3 print:break-inside-avoid">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-start gap-2.5">
                    <span className="text-xs font-semibold text-text-muted mt-0.5 shrink-0">Q{index + 1}.</span>
                    <p className="text-sm font-medium text-text">{q.question}</p>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <span className="badge bg-primary-light text-primary no-print">{q.type}</span>
                    <span className="badge bg-bg text-text-secondary">{q.marks}M</span>
                  </div>
                </div>

                {q.options && q.options.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mb-2 ml-6">
                    {q.options.map((opt, i) => (
                      <div key={i} className="flex items-center gap-2 p-2 bg-bg rounded-md text-sm">
                        <span className="w-5 h-5 shrink-0 rounded-full bg-border flex items-center justify-center text-[10px] font-semibold text-text-secondary">
                          {String.fromCharCode(65 + i)}
                        </span>
                        <span className="text-text-secondary">{opt}</span>
                      </div>
                    ))}
                  </div>
                )}

                {q.answer && (
                  <div className={`ml-6 mt-2 p-2.5 bg-success-light border border-emerald-100 rounded-md ${printMode === "student" ? "print:hidden" : ""}`}>
                    <p className="text-[10px] font-semibold text-emerald-700 uppercase tracking-wide mb-0.5">Answer</p>
                    <p className="text-sm text-emerald-900">{q.answer}</p>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="mt-6 flex flex-wrap gap-3 no-print pb-4">
            <button onClick={handleCreateAnother} className="btn-secondary inline-flex items-center gap-2">
              <Plus size={16} /> Create Another
            </button>
            <button onClick={() => handlePrint("student")} className="btn-primary inline-flex items-center gap-2">
              <Printer size={16} /> Print Student Copy
            </button>
            <button onClick={() => handlePrint("answers")} className="btn-secondary inline-flex items-center gap-2">
              <KeyRound size={16} /> Print Answer Key
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
