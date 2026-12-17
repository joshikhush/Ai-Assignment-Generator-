"use client";
import React from "react";
import { UploadCloud, Plus, X, ArrowRight, ArrowLeft, Loader2, FileText } from "lucide-react";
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
    const typeOk =
      ACCEPTED_TYPES.includes(candidate.type) || /\.(pdf|txt|jpe?g|png|webp)$/i.test(candidate.name);
    if (!typeOk) {
      setFormError("Unsupported file type. Please choose a PDF, TXT, JPEG, PNG or WEBP file.");
      return;
    }
    if (candidate.size > MAX_FILE_BYTES) {
      setFormError("That file is larger than 10MB. Please choose a smaller file.");
      return;
    }
    setFormError(null);
    setFile(candidate);
  };

  const clearFile = () => {
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const {
    subject,
    setSubject,
    gradeLevel,
    setGradeLevel,
    dueDate,
    setDueDate,
    questionTypes,
    addQuestionType,
    updateQuestionType,
    removeQuestionType,
    additionalInfo,
    setAdditionalInfo,
    isSubmitting,
    setIsSubmitting,
  } = useAssignmentStore();

  // Reset isSubmitting when the page loads or the user navigates away
  // This ensures the button is never stuck in the "Generating..." state!
  React.useEffect(() => {
    setIsSubmitting(false);
    return () => setIsSubmitting(false);
  }, [setIsSubmitting]);

  const totalQuestions = questionTypes.reduce((acc, q) => acc + q.count, 0);
  const totalMarks = questionTypes.reduce((acc, q) => acc + q.count * q.marks, 0);

  const handleNextSubmit = async () => {
    setFormError(null);
    if (!subject.trim()) {
      setFormError("Please enter the Subject/Topic for your assignment.");
      return;
    }
    if (!dueDate) {
      setFormError("Please select a Due Date for your assignment before proceeding.");
      return;
    }
    if (totalQuestions === 0 || totalMarks === 0) {
      setFormError("Your assignment must contain at least 1 question and 1 mark.");
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        subject: subject.trim(),
        gradeLevel: gradeLevel.trim(),
        dueDate,
        totalQuestions,
        totalMarks,
        questionTypes: questionTypes.map(({ type, count, marks }) => ({ type, count, marks })),
        additionalInfo,
      };

      // Multipart so an optional reference file can travel with the fields.
      const body = new FormData();
      body.append("payload", JSON.stringify(payload));
      if (file) body.append("file", file);

      const response = await fetch(`${API_URL}/api/assignments/create`, { method: "POST", body });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Something went wrong. Please try again.");
      }

      // Navigate to the result page where we wait for the AI to finish
      router.push(`/result/${data.assignmentId}`);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Something went wrong.";
      setFormError(
        message === "Failed to fetch" ? "Could not reach the server. Please check your connection and try again." : message
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-8">
        <button onClick={() => router.push('/')} className="p-2 hover:bg-gray-200 rounded-full transition">
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-xl font-bold">Assignment</h1>
      </div>

      <div className="flex items-center gap-2 mb-6">
        <div className="w-3 h-3 bg-green-500 rounded-full"></div>
        <h2 className="text-lg font-bold">Create Assignment</h2>
      </div>
      <p className="text-gray-500 mb-8">Set up a new assignment for your students</p>

      {/* Main Form Card */}
      <div className="bg-white rounded-3xl p-5 sm:p-8 shadow-sm border border-gray-100">
        <h3 className="text-xl font-bold mb-1">Assignment Details</h3>
        <p className="text-gray-500 text-sm mb-8">Basic information about your assignment.</p>

        {/* Upload Area: optional reference material (PDF/TXT text is extracted; images are read by the AI) */}
        <div className="mb-8">
          <input
            ref={fileInputRef}
            id="reference-file"
            type="file"
            accept=".pdf,.txt,.jpg,.jpeg,.png,.webp,application/pdf,text/plain,image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
          {file ? (
            <div className="flex items-center gap-3 border border-gray-200 rounded-2xl p-4">
              <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center shrink-0">
                <FileText size={20} className="text-orange-500" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-gray-900 truncate">{file.name}</p>
                <p className="text-xs text-gray-500">{formatSize(file.size)} · will be used as reference material</p>
              </div>
              <button
                type="button"
                onClick={clearFile}
                aria-label="Remove file"
                className="p-2 text-gray-400 hover:text-red-500 rounded-full hover:bg-gray-50 transition"
              >
                <X size={18} />
              </button>
            </div>
          ) : (
            <label
              htmlFor="reference-file"
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                pickFile(e.dataTransfer.files?.[0]);
              }}
              className={`border-2 border-dashed rounded-2xl p-8 sm:p-10 flex flex-col items-center justify-center text-center transition cursor-pointer
                ${isDragging ? "border-orange-400 bg-orange-50" : "border-gray-200 hover:bg-gray-50"}`}
            >
              <UploadCloud className="text-gray-400 mb-3" size={32} />
              <p className="font-semibold text-gray-700 mb-1">Choose a file or drag &amp; drop it here</p>
              <p className="text-xs text-gray-400 mb-4">Optional reference material · PDF, TXT, JPEG, PNG, WEBP · up to 10MB</p>
              <span className="px-6 py-2 border border-gray-200 rounded-full text-sm font-medium hover:border-gray-300">
                Browse File
              </span>
            </label>
          )}
        </div>

        {/* Form Fields */}
        <div className="space-y-6">
          {/* Subject / Topic */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="subject" className="block text-sm font-semibold text-gray-900 mb-2">
                Subject / Topic <span className="text-red-500">*</span>
              </label>
              <input
                id="subject"
                type="text"
                required
                maxLength={200}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Class 8 Science – Photosynthesis"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>
            <div>
              <label htmlFor="gradeLevel" className="block text-sm font-semibold text-gray-900 mb-2">
                Grade / Class <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                id="gradeLevel"
                type="text"
                maxLength={50}
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                placeholder="e.g. Class 8"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>
          </div>

          {/* Due Date */}
          <div>
            <label htmlFor="dueDate" className="block text-sm font-semibold text-gray-900 mb-2">Due Date <span className="text-red-500">*</span></label>
            <div className="relative">
              <input
                id="dueDate"
                type="date"
                min={new Date().toISOString().slice(0, 10)}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>
          </div>

          {/* Question Types */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="block text-sm font-semibold text-gray-900">Question Type</label>
              <div className="hidden sm:flex gap-12 mr-16 text-sm font-medium text-gray-500">
                <span>No. of Questions</span>
                <span>Marks</span>
              </div>
            </div>

            <div className="space-y-3 mb-4">
              {questionTypes.map((qt) => (
                <div key={qt.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-4 pb-3 sm:pb-0 border-b sm:border-0 border-gray-100">
                  <button
                    type="button"
                    onClick={() => removeQuestionType(qt.id)}
                    aria-label="Remove question type"
                    className="p-2 text-gray-300 hover:text-red-500 transition-colors"
                  >
                    <X size={16} />
                  </button>

                  <select
                    value={qt.type}
                    onChange={(e) => updateQuestionType(qt.id, 'type', e.target.value)}
                    aria-label="Question type"
                    className="flex-1 min-w-0 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none"
                  >
                    <option value="Multiple Choice Questions">Multiple Choice Questions</option>
                    <option value="Short Questions">Short Questions</option>
                    <option value="Diagram/Graph-Based Questions">Diagram/Graph-Based Questions</option>
                    <option value="Numerical Problems">Numerical Problems</option>
                  </select>

                  <span className="hidden sm:inline text-gray-400">×</span>

                  {/* Number of Questions Counter */}
                  {/* Counters: share one line under the dropdown on phones */}
                  <div className="flex w-full sm:w-auto items-center justify-end gap-2 sm:gap-4">
                    <span className="sm:hidden text-xs text-gray-500">Questions</span>
                    <div className="w-[84px] sm:w-24 shrink-0 flex items-center justify-between bg-gray-50 border border-gray-200 rounded-xl px-3 py-2">
                      <button type="button" aria-label="Fewer questions" onClick={() => updateQuestionType(qt.id, 'count', qt.count - 1)} className="text-gray-400 hover:text-black font-bold px-1">−</button>
                      <span className="font-medium text-sm">{qt.count}</span>
                      <button type="button" aria-label="More questions" onClick={() => updateQuestionType(qt.id, 'count', Math.min(qt.count + 1, 50))} className="text-gray-400 hover:text-black font-bold px-1">+</button>
                    </div>

                    {/* Marks Counter */}
                    <span className="sm:hidden ml-1 text-xs text-gray-500">Marks</span>
                    <div className="w-[84px] sm:w-24 shrink-0 flex items-center justify-between bg-gray-50 border border-gray-200 rounded-xl px-3 py-2">
                      <button type="button" aria-label="Fewer marks" onClick={() => updateQuestionType(qt.id, 'marks', qt.marks - 1)} className="text-gray-400 hover:text-black font-bold px-1">−</button>
                      <span className="font-medium text-sm">{qt.marks}</span>
                      <button type="button" aria-label="More marks" onClick={() => updateQuestionType(qt.id, 'marks', Math.min(qt.marks + 1, 20))} className="text-gray-400 hover:text-black font-bold px-1">+</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={addQuestionType}
              className="flex items-center gap-2 text-sm font-semibold text-gray-900 hover:text-orange-500 transition mt-4"
            >
              <div className="w-6 h-6 bg-black text-white rounded-full flex items-center justify-center">
                <Plus size={16} />
              </div>
              Add Question Type
            </button>
          </div>

          {/* Totals Summary */}
          <div className="flex flex-col items-end gap-1 text-sm font-medium text-gray-900 mt-6 pt-6 border-t border-gray-100">
            <p>Total Questions : {totalQuestions}</p>
            <p>Total Marks : {totalMarks}</p>
          </div>

          {/* Additional Info */}
          <div>
            <label className="block text-sm font-semibold text-gray-900 mb-2">Additional Information (For better output)</label>
            <textarea
              value={additionalInfo}
              onChange={(e) => setAdditionalInfo(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm min-h-[100px] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              placeholder="e.g. Generate a question paper for 3-hour exam duration..."
            ></textarea>
          </div>
        </div>

        {formError && (
          <div role="alert" className="mt-8 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
            {formError}
          </div>
        )}

        {/* Footer Buttons */}
        <div className="flex justify-between items-center gap-3 mt-10 pt-6">
          <button onClick={() => router.push('/')} className="flex items-center gap-2 px-6 py-3 border border-gray-200 rounded-full font-medium hover:bg-gray-50 transition">
            <ArrowLeft size={18} /> Previous
          </button>
          <button
            onClick={handleNextSubmit}
            disabled={isSubmitting}
            className="flex items-center gap-2 px-8 py-3 bg-[#1a1a1a] text-white rounded-full font-medium hover:bg-gray-800 transition disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={18} className="animate-spin" /> Generating...
              </>
            ) : (
              <>
                Next <ArrowRight size={18} />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
