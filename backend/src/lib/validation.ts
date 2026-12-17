// Input validation for new assignments and output validation for AI papers.

export const ALLOWED_QUESTION_TYPES = [
  'Multiple Choice Questions',
  'Short Questions',
  'Diagram/Graph-Based Questions',
  'Numerical Problems',
] as const;

export const isMcqType = (type: string) => /multiple choice|mcq/i.test(type);

export interface QuestionTypeInput {
  type: string;
  count: number;
  marks: number;
}

export interface AssignmentInput {
  subject: string;
  gradeLevel: string;
  dueDate: string;
  questionTypes: QuestionTypeInput[];
  additionalInfo: string;
  totalQuestions: number;
  totalMarks: number;
}

type InputResult = { ok: true; value: AssignmentInput } | { ok: false; errors: string[] };

const isPositiveInt = (n: unknown, max: number) =>
  typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= max;

/** Validates the create-assignment body. Totals are always computed here, never trusted from the client. */
export const validateAssignmentInput = (body: any): InputResult => {
  const errors: string[] = [];
  if (!body || typeof body !== 'object') return { ok: false, errors: ['Request body is missing.'] };

  const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
  if (!subject) errors.push('Subject/Topic is required.');
  else if (subject.length > 200) errors.push('Subject/Topic must be 200 characters or fewer.');

  const gradeLevel = typeof body.gradeLevel === 'string' ? body.gradeLevel.trim() : '';
  if (gradeLevel.length > 50) errors.push('Grade level must be 50 characters or fewer.');

  const additionalInfo = typeof body.additionalInfo === 'string' ? body.additionalInfo.trim() : '';
  if (additionalInfo.length > 2000) errors.push('Additional information must be 2000 characters or fewer.');

  const dueDate = typeof body.dueDate === 'string' ? body.dueDate.trim() : '';
  if (!dueDate) {
    errors.push('Due date is required.');
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || Number.isNaN(Date.parse(dueDate))) {
    errors.push('Due date must be a valid date (YYYY-MM-DD).');
  } else {
    // Allow "today" in any timezone by comparing against yesterday (UTC).
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    if (dueDate < yesterday) errors.push('Due date cannot be in the past.');
  }

  const questionTypes: QuestionTypeInput[] = [];
  if (!Array.isArray(body.questionTypes) || body.questionTypes.length === 0) {
    errors.push('At least one question type is required.');
  } else if (body.questionTypes.length > 10) {
    errors.push('No more than 10 question types are allowed.');
  } else {
    body.questionTypes.forEach((qt: any, i: number) => {
      const row = `Question type #${i + 1}`;
      if (!qt || !ALLOWED_QUESTION_TYPES.includes(qt.type)) {
        errors.push(`${row}: type must be one of ${ALLOWED_QUESTION_TYPES.join(', ')}.`);
        return;
      }
      if (!isPositiveInt(qt.count, 50)) errors.push(`${row}: number of questions must be a whole number from 1 to 50.`);
      if (!isPositiveInt(qt.marks, 20)) errors.push(`${row}: marks must be a whole number from 1 to 20.`);
      questionTypes.push({ type: qt.type, count: qt.count, marks: qt.marks });
    });
  }

  if (errors.length) return { ok: false, errors };

  const totalQuestions = questionTypes.reduce((s, q) => s + q.count, 0);
  const totalMarks = questionTypes.reduce((s, q) => s + q.count * q.marks, 0);
  if (totalQuestions > 100) return { ok: false, errors: ['A paper can have at most 100 questions in total.'] };

  return {
    ok: true,
    value: { subject, gradeLevel, dueDate, questionTypes, additionalInfo, totalQuestions, totalMarks },
  };
};

export interface GeneratedQuestion {
  type: string;
  question: string;
  options?: string[];
  answer: string;
  marks: number;
}

type PaperResult = { ok: true; paper: { paper: GeneratedQuestion[] } } | { ok: false; error: string };

/** Checks the AI output shape and that it matches what the teacher asked for. */
export const validateGeneratedPaper = (
  data: any,
  expected: { totalQuestions: number; totalMarks: number },
): PaperResult => {
  if (!data || !Array.isArray(data.paper) || data.paper.length === 0) {
    return { ok: false, error: 'AI response did not contain a non-empty "paper" array.' };
  }

  for (let i = 0; i < data.paper.length; i++) {
    const q = data.paper[i];
    const label = `Question ${i + 1}`;
    if (!q || typeof q !== 'object') return { ok: false, error: `${label} is not an object.` };
    if (typeof q.question !== 'string' || !q.question.trim()) return { ok: false, error: `${label} has no question text.` };
    if (typeof q.type !== 'string' || !q.type.trim()) return { ok: false, error: `${label} has no type.` };
    if (typeof q.marks !== 'number' || !(q.marks > 0)) return { ok: false, error: `${label} has invalid marks.` };
    if (isMcqType(q.type)) {
      if (!Array.isArray(q.options) || q.options.length < 2 || q.options.some((o: unknown) => typeof o !== 'string')) {
        return { ok: false, error: `${label} is an MCQ but has no valid options.` };
      }
      if (typeof q.answer !== 'string' || !q.answer.trim()) {
        return { ok: false, error: `${label} is an MCQ but has no answer.` };
      }
    }
  }

  if (data.paper.length !== expected.totalQuestions) {
    return {
      ok: false,
      error: `AI returned ${data.paper.length} questions but ${expected.totalQuestions} were requested.`,
    };
  }
  const marks = data.paper.reduce((s: number, q: GeneratedQuestion) => s + q.marks, 0);
  if (marks !== expected.totalMarks) {
    return { ok: false, error: `AI returned ${marks} total marks but ${expected.totalMarks} were requested.` };
  }

  const paper = data.paper.map((q: any) => ({
    type: q.type.trim(),
    question: q.question.trim(),
    ...(Array.isArray(q.options) && q.options.length ? { options: q.options } : {}),
    answer: typeof q.answer === 'string' ? q.answer : String(q.answer ?? ''),
    marks: q.marks,
  }));
  return { ok: true, paper: { paper } };
};
