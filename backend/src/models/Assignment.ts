import mongoose, { Schema, Document } from 'mongoose';

export interface IQuestionType {
  type: string;
  count: number;
  marks: number;
}

export type AssignmentStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface IAssignment extends Document {
  subject: string;
  gradeLevel: string;
  dueDate: string;
  questionTypes: IQuestionType[];
  additionalInfo: string;
  totalMarks: number;
  totalQuestions: number;
  status: AssignmentStatus;
  generatedPaper: any; // AI JSON output, or { error } when generation failed
  referenceFileName: string;
  referenceText?: string;
  referenceFile?: { mimeType: string; data: Buffer };
  createdAt: Date;
}

const AssignmentSchema: Schema = new Schema({
  // Older documents predate this field, so it isn't required at the schema level
  // (the API validation requires it for every new assignment).
  subject: { type: String, default: '' },
  gradeLevel: { type: String, default: '' },
  dueDate: { type: String, required: true },

  questionTypes: [{
    type: { type: String, required: true },
    count: { type: Number, required: true },
    marks: { type: Number, required: true },
  }],

  additionalInfo: { type: String, default: '' },
  totalMarks: { type: Number, required: true },
  totalQuestions: { type: Number, required: true },

  status: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed'],
    default: 'pending',
  },

  generatedPaper: { type: Schema.Types.Mixed, default: null },

  // Optional uploaded reference material. The heavy fields are excluded from
  // queries by default and only loaded by the worker.
  referenceFileName: { type: String, default: '' },
  referenceText: { type: String, select: false },
  referenceFile: {
    type: new Schema({ mimeType: String, data: Buffer }, { _id: false }),
    select: false,
  },

  createdAt: { type: Date, default: Date.now },
});

AssignmentSchema.index({ createdAt: -1 });

export default mongoose.model<IAssignment>('Assignment', AssignmentSchema);
