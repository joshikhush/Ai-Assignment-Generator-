import { isMcqType, type QuestionTypeInput } from './validation';

export interface PromptInput {
  subject: string;
  gradeLevel?: string;
  dueDate: string;
  questionTypes: QuestionTypeInput[];
  additionalInfo?: string;
  totalQuestions: number;
  totalMarks: number;
  referenceText?: string | undefined;
  /** True when a reference file (image / scanned PDF) is attached to the request. */
  hasAttachment?: boolean;
}

// Keeps the prompt within a sensible size when a long document is uploaded.
export const MAX_REFERENCE_CHARS = 30_000;

export const buildPrompt = (input: PromptInput, previousError?: string): string => {
  const breakdown = input.questionTypes
    .map(
      (qt, i) =>
        `${i + 1}. "${qt.type}": exactly ${qt.count} question(s), each worth exactly ${qt.marks} mark(s)` +
        (isMcqType(qt.type) ? ' (multiple choice: 4 options, one correct)' : ''),
    )
    .join('\n');

  const lines = [
    'You are an expert teacher writing an exam / assignment paper.',
    '',
    `Subject / Topic: ${input.subject}`,
    input.gradeLevel ? `Grade / Class level: ${input.gradeLevel}` : '',
    `Due date: ${input.dueDate}`,
    input.additionalInfo ? `Teacher's additional instructions: ${input.additionalInfo}` : '',
    '',
    'Question breakdown (follow it exactly, in this order):',
    breakdown,
    '',
    `The paper must contain exactly ${input.totalQuestions} questions and the marks must add up to exactly ${input.totalMarks}.`,
  ];

  if (input.hasAttachment) {
    lines.push('', 'Base the questions on the attached reference file supplied by the teacher.');
  }

  if (input.referenceText) {
    lines.push(
      '',
      'Base the questions on the following reference material supplied by the teacher:',
      '<<<REFERENCE',
      input.referenceText.slice(0, MAX_REFERENCE_CHARS),
      'REFERENCE>>>',
    );
  }

  lines.push(
    '',
    'Respond with ONLY a JSON object of this exact shape, with no markdown and no extra keys:',
    '{',
    '  "paper": [',
    '    { "type": "<one of the question type names above, copied exactly>",',
    '      "question": "<the question text>",',
    '      "options": ["<option A>", "<option B>", "<option C>", "<option D>"],',
    '      "answer": "<the correct answer; for MCQs the full text of the correct option>",',
    '      "marks": <integer marks for this question> }',
    '  ]',
    '}',
    'Rules: include "options" only for multiple choice questions. Every question must have "type", "question", "answer" and "marks".',
    'Diagram/graph-based questions must describe the diagram in words since no images can be shown.',
  );

  if (previousError) {
    lines.push('', `Your previous attempt was rejected because: ${previousError} Fix this in your new answer.`);
  }

  return lines.filter((l, i, arr) => !(l === '' && arr[i - 1] === '')).join('\n');
};
