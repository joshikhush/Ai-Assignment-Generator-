export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001").replace(/\/$/, "");

export interface Question {
  type: string;
  question: string;
  options?: string[];
  answer: string;
  marks: number;
}

/** Returns the question list if the AI output has the expected shape, otherwise null. */
export function parsePaper(data: unknown): Question[] | null {
  const paper = (data as { paper?: unknown } | null)?.paper;
  if (!Array.isArray(paper) || paper.length === 0) return null;
  const ok = paper.every(
    (q) => q && typeof q === "object" && typeof q.question === "string" && q.question.trim() !== ""
  );
  if (!ok) return null;
  return paper.map((q) => ({
    type: typeof q.type === "string" ? q.type : "Question",
    question: q.question,
    options: Array.isArray(q.options) ? q.options.filter((o: unknown) => typeof o === "string") : undefined,
    answer: q.answer == null ? "" : String(q.answer),
    marks: typeof q.marks === "number" ? q.marks : 0,
  }));
}
