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
    <div className="max-w-4xl mx-auto print:max-w-none print:p-0 pb-8">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6 no-print">
        <button onClick={() => router.push("/assessments")} className="p-2.5 rounded-2xl hover:bg-white/60 transition">
          <ArrowLeft size={18} />
        </button>
        <h1 className="heading text-2xl font-bold text-text">Assessment Result</h1>
      </div>

      {/* Waiting */}
      {status === "waiting" && (
        <div className="card p-10 sm:p-16 flex flex-col items-center text-center">
          <div className="w-20 h-20 rounded-3xl bg-primary-light flex items-center justify-center mb-6">
            <div className="w-4 h-4 rounded-full bg-primary animate-pulse" />
          </div>
          <h2 className="heading text-xl font-bold text-text mb-2">Generating your paper...</h2>
          <p className="text-sm text-text-muted max-w-md">
            AI is crafting your questions. This usually takes 10–30 seconds. The page updates automatically.
          </p>
        </div>
      )}

      {/* Failed */}
      {status === "failed" && (
        <div className="card p-10 sm:p-16 flex flex-col items-center text-center">
          <div className="w-20 h-20 rounded-3xl bg-error-light flex items-center justify-center mb-6">
            <AlertCircle size={32} className="text-error" />
          </div>
          <h2 className="heading text-xl font-bold text-text mb-3">Generation Failed</h2>
          <div className="text-sm text-error bg-error-light p-4 rounded-2xl border border-error/20 max-w-xl text-left break-words whitespace-pre-wrap max-h-40 overflow-y-auto mb-6">
            {errorMessage || "Something went wrong. Please try again."}
          </div>
          <button onClick={handleCreateAnother} className="btn-primary">Try Again</button>
        </div>
      )}

      {/* Completed */}
      {status === "completed" && (
        <div>
          {/* Success banner */}
          <div className="flex items-center gap-3 p-4 bg-success-light rounded-2xl mb-6 no-print">
            <CheckCircle size={18} className="text-success shrink-0" />
            <p className="text-sm font-semibold text-success">Your paper is ready!</p>
          </div>

          {/* Paper */}
          <div className="bg-white rounded-[28px] p-6 sm:p-8 shadow-sm print:shadow-none print:rounded-none print:p-0">
            {/* Paper header */}
            <div className="mb-6 pb-5 border-b border-border">
              <h2 className="heading text-2xl font-bold text-text">{meta.subject || "Question Paper"}</h2>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-text-secondary">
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
            <div className="space-y-4 print:space-y-2">
              {questions.map((q, index) => (
                <div key={index} className="p-4 sm:p-5 rounded-2xl bg-bg/50 print:bg-transparent print:rounded-none print:p-0 print:pb-3 print:break-inside-avoid">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-start gap-3">
                      <span className="w-8 h-8 rounded-xl bg-primary-light flex items-center justify-center text-xs font-bold text-primary shrink-0 mt-0.5 print:bg-transparent print:w-auto print:h-auto">
                        {index + 1}
                      </span>
                      <p className="text-sm font-medium text-text leading-relaxed">{q.question}</p>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <span className="badge bg-primary-light text-primary no-print">{q.type}</span>
                      <span className="badge bg-tile-peach text-text-secondary">{q.marks}M</span>
                    </div>
                  </div>

                  {q.options && q.options.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2 ml-11 print:ml-8">
                      {q.options.map((opt, i) => (
                        <div key={i} className="flex items-center gap-2.5 p-2.5 bg-white rounded-xl text-sm print:bg-transparent print:p-1">
                          <span className="w-6 h-6 shrink-0 rounded-lg bg-primary-light flex items-center justify-center text-[10px] font-bold text-primary">
                            {String.fromCharCode(65 + i)}
                          </span>
                          <span className="text-text-secondary">{opt}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {q.answer && (
                    <div className={`ml-11 mt-2 p-3 bg-success-light rounded-xl print:ml-8 ${printMode === "student" ? "print:hidden" : ""}`}>
                      <p className="text-[10px] font-bold text-success uppercase tracking-wide mb-0.5">Answer</p>
                      <p className="text-sm text-text leading-relaxed">{q.answer}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="mt-6 flex flex-wrap gap-3 no-print">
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
