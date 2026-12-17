"use client";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { useParams, useRouter } from "next/navigation";
import { io } from "socket.io-client";
import { CheckCircle, Loader2, ArrowLeft, AlertCircle, Printer, KeyRound } from "lucide-react";
import { useAssignmentStore } from "@/store/useAssignmentStore";
import { API_URL, parsePaper, type Question } from "@/lib/api";

const BAD_SHAPE_MESSAGE =
  "The generated paper came back in an unexpected format, so it can't be displayed. Please try creating it again.";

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
  // Which version the next print shows. Only affects print styles, not the screen.
  const [printMode, setPrintMode] = useState<"student" | "answers">("answers");

  const handlePrint = (mode: "student" | "answers") => {
    flushSync(() => setPrintMode(mode)); // apply print classes before the dialog opens
    window.print();
  };

  useEffect(() => {
    if (!assignmentId) return;

    let isDone = false; // Stops socket + polling from both handling the result

    const finishWithPaper = (raw: unknown) => {
      if (isDone) return;
      isDone = true;
      cleanup();
      const parsed = parsePaper(raw);
      if (parsed) {
        setQuestions(parsed);
        setStatus("completed");
      } else {
        setErrorMessage(BAD_SHAPE_MESSAGE);
        setStatus("failed");
      }
    };

    const finishWithError = (message?: string) => {
      if (isDone) return;
      isDone = true;
      cleanup();
      setErrorMessage(message || "Generation failed without a specific error.");
      setStatus("failed");
    };

    // ── 1. WebSocket listener (fastest path) ────────────────────────────────
    const socket = io(API_URL, { transports: ["websocket", "polling"] });
    // (Re)join the room on every connect so a reconnect doesn't lose updates.
    socket.on("connect", () => socket.emit("join-assignment", assignmentId));
    socket.on("assignment-completed", (data: { generatedPaper?: unknown }) => finishWithPaper(data?.generatedPaper));
    socket.on("assignment:failed", (data: { error?: string }) => finishWithError(data?.error));

    // ── 2. Polling fallback (covers events sent before we joined the room) ──
    const poll = async () => {
      if (isDone) return;
      try {
        const res = await fetch(`${API_URL}/api/assignments/${assignmentId}/status`);
        if (res.status === 404) return finishWithError("This assignment could not be found.");
        if (!res.ok) return;
        const data = await res.json();
        setMeta({ subject: data.subject, dueDate: data.dueDate, totalMarks: data.totalMarks, totalQuestions: data.totalQuestions });
        if (data.status === "completed") finishWithPaper(data.generatedPaper);
        else if (data.status === "failed") finishWithError(data.generatedPaper?.error);
      } catch {
        // Network blip: try again on the next tick
      }
    };
    poll(); // Check immediately so revisiting a finished assignment is instant
    const pollInterval = setInterval(poll, 3000);

    function cleanup() {
      clearInterval(pollInterval);
      socket.disconnect();
    }

    return () => {
      isDone = true;
      cleanup();
    };
  }, [assignmentId]);

  const handleCreateAnother = () => {
    resetForm();
    router.push("/create");
  };

  return (
    <div className="max-w-4xl mx-auto py-6 sm:py-10 sm:px-4 print:p-0 print:max-w-none">
      {/* Header */}
      <div className="flex items-center gap-3 mb-8 print:hidden">
        <button onClick={() => router.push("/")} aria-label="Back to assignments" className="p-2 hover:bg-gray-200 rounded-full transition">
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-xl font-bold">Generated Assignment</h1>
      </div>

      {/* Waiting State */}
      {status === "waiting" && (
        <div className="flex flex-col items-center justify-center min-h-[50vh] gap-6 text-center">
          <div className="w-20 h-20 rounded-full bg-orange-50 flex items-center justify-center">
            <Loader2 size={40} className="text-orange-500 animate-spin" />
          </div>
          <h2 className="text-2xl font-bold text-gray-800">AI is generating your paper...</h2>
          <p className="text-gray-500 max-w-md">
            Our AI is crafting your assignment right now. This usually takes 10–30 seconds.
            This page will automatically update when it&apos;s ready!
          </p>
          <div className="flex gap-2 mt-2">
            <span className="w-2 h-2 rounded-full bg-orange-400 animate-bounce" style={{ animationDelay: "0ms" }} />
            <span className="w-2 h-2 rounded-full bg-orange-400 animate-bounce" style={{ animationDelay: "150ms" }} />
            <span className="w-2 h-2 rounded-full bg-orange-400 animate-bounce" style={{ animationDelay: "300ms" }} />
          </div>
        </div>
      )}

      {/* Failed State */}
      {status === "failed" && (
        <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4 text-center">
          <AlertCircle size={56} className="text-red-400" />
          <h2 className="text-2xl font-bold text-gray-800">Generation Failed</h2>

          <div className="text-red-700 bg-red-50 p-4 rounded-xl border border-red-200 max-w-xl text-sm break-words text-left overflow-y-auto max-h-48 whitespace-pre-wrap">
            {errorMessage || "Something went wrong while generating your assignment. Please try again."}
          </div>

          <button onClick={handleCreateAnother} className="mt-4 px-6 py-3 bg-black text-white rounded-full font-medium hover:bg-gray-800 transition">
            Try Again
          </button>
        </div>
      )}

      {/* Completed State */}
      {status === "completed" && (
        <div>
          <div className="flex items-center gap-3 mb-6 p-4 bg-green-50 border border-green-200 rounded-2xl print:hidden">
            <CheckCircle size={24} className="text-green-500" />
            <p className="font-semibold text-green-800">Your assignment paper is ready!</p>
          </div>

          {/* Paper header (screen and print) */}
          <div className="mb-6 pb-4 border-b border-gray-200">
            <h2 className="text-2xl font-bold text-gray-900">{meta.subject || "Question Paper"}</h2>
            <div className="mt-1 flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-600">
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

          <div className="space-y-4 print:space-y-3">
            {questions.map((q, index) => (
              <div key={index} className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-100 print:shadow-none print:border-0 print:rounded-none print:p-0 print:pb-3 print:break-inside-avoid">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3">
                  <div className="flex items-start gap-3">
                    <span className="font-bold text-gray-400 text-sm mt-0.5">Q{index + 1}.</span>
                    <p className="font-semibold text-gray-900">{q.question}</p>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <span className="text-xs font-medium bg-orange-100 text-orange-700 px-2 py-1 rounded-full print:hidden">{q.type}</span>
                    <span className="text-xs font-medium bg-gray-100 text-gray-700 px-2 py-1 rounded-full">{q.marks} mark{q.marks !== 1 ? "s" : ""}</span>
                  </div>
                </div>

                {/* MCQ Options */}
                {q.options && q.options.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3 ml-6">
                    {q.options.map((opt, i) => (
                      <div key={i} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg text-sm">
                        <span className="w-5 h-5 shrink-0 rounded-full bg-gray-200 flex items-center justify-center text-xs font-bold text-gray-600">
                          {String.fromCharCode(65 + i)}
                        </span>
                        {opt}
                      </div>
                    ))}
                  </div>
                )}

                {/* Answer */}
                {q.answer && (
                  <div className={`ml-6 mt-3 p-3 bg-green-50 border border-green-100 rounded-xl ${printMode === "student" ? "print:hidden" : ""}`}>
                    <p className="text-xs font-semibold text-green-700 mb-1">Answer</p>
                    <p className="text-sm text-green-900">{q.answer}</p>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-3 print:hidden">
            <button onClick={handleCreateAnother} className="px-6 py-3 border border-gray-200 rounded-full font-medium hover:bg-gray-50 transition">
              Create Another
            </button>
            <button
              onClick={() => handlePrint("student")}
              className="flex items-center gap-2 px-6 py-3 bg-black text-white rounded-full font-medium hover:bg-gray-800 transition"
            >
              <Printer size={18} /> Print Student Copy
            </button>
            <button
              onClick={() => handlePrint("answers")}
              className="flex items-center gap-2 px-6 py-3 border border-black rounded-full font-medium hover:bg-gray-50 transition"
            >
              <KeyRound size={18} /> Print with Answer Key
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
