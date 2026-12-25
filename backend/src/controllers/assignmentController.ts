import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Assignment from '../models/Assignment';
import { assignmentQueue } from '../lib/queue';
import { validateAssignmentInput } from '../lib/validation';
import { extractReference, UploadError, type ReferenceMaterial } from '../lib/upload';

// If Redis is unreachable, BullMQ waits forever; fail the request instead.
const QUEUE_TIMEOUT_MS = 10_000;
const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`Timed out after ${ms}ms`)), ms)),
  ]);

export const createAssignment = async (req: Request, res: Response): Promise<void> => {
  const check = validateAssignmentInput(req.body);
  if (!check.ok) {
    res.status(400).json({ success: false, message: check.errors[0], errors: check.errors });
    return;
  }
  const input = check.value;

  let reference: ReferenceMaterial | undefined;
  if (req.file) {
    try {
      reference = await extractReference(req.file);
    } catch (err: any) {
      const message = err instanceof UploadError ? err.message : 'Could not read the uploaded file.';
      res.status(400).json({ success: false, message, errors: [message] });
      return;
    }
  }

  try {
    const saved = await new Assignment({
      ...input,
      status: 'pending',
      ...(reference && {
        referenceFileName: reference.fileName,
        referenceText: reference.text,
        referenceFile: reference.inline,
      }),
    }).save();
    const assignmentId = String(saved._id);

    try {
      await withTimeout(
        assignmentQueue.add('generate-paper', { assignmentId, promptData: input }),
        QUEUE_TIMEOUT_MS,
      );
    } catch (queueError: any) {
      console.error('Could not queue assignment:', queueError?.message);
      await Assignment.findByIdAndUpdate(assignmentId, {
        status: 'failed',
        generatedPaper: { error: 'The generation queue is unavailable. Please try again shortly.' },
      });
      res.status(503).json({ success: false, message: 'The generation service is temporarily unavailable. Please try again shortly.' });
      return;
    }

    res.status(201).json({
      success: true,
      message: 'Assignment received and queue task started!',
      assignmentId,
    });
  } catch (error: any) {
    console.error('Error in createAssignment controller:', error?.message);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

export const getAssignmentStatus = async (req: Request, res: Response): Promise<void> => {
  const id = String(req.params.id);
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ success: false, message: 'Assignment not found' });
    return;
  }

  try {
    const assignment = await Assignment.findById(id);
    if (!assignment) {
      res.status(404).json({ success: false, message: 'Assignment not found' });
      return;
    }

    res.status(200).json({
      success: true,
      status: assignment.status,
      subject: assignment.subject,
      dueDate: assignment.dueDate,
      totalMarks: assignment.totalMarks,
      totalQuestions: assignment.totalQuestions,
      generatedPaper: assignment.generatedPaper,
    });
  } catch (error: any) {
    console.error('Error in getAssignmentStatus:', error?.message);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

/** DELETE /api/assignments/:id */
export const deleteAssignment = async (req: Request, res: Response): Promise<void> => {
  const id = String(req.params.id);
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ success: false, message: 'Assignment not found' });
    return;
  }

  try {
    const deleted = await Assignment.findByIdAndDelete(id);
    if (!deleted) {
      res.status(404).json({ success: false, message: 'Assignment not found' });
      return;
    }
    res.status(200).json({ success: true, message: 'Assignment deleted' });
  } catch (error: any) {
    console.error('Error in deleteAssignment:', error?.message);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

/** GET /api/assignments/stats — aggregate counts for the dashboard. */
export const getAssignmentStats = async (_req: Request, res: Response): Promise<void> => {
  try {
    const [total, completed, failed, pending, processing] = await Promise.all([
      Assignment.countDocuments({}),
      Assignment.countDocuments({ status: 'completed' }),
      Assignment.countDocuments({ status: 'failed' }),
      Assignment.countDocuments({ status: 'pending' }),
      Assignment.countDocuments({ status: 'processing' }),
    ]);

    const upcoming = await Assignment.countDocuments({
      dueDate: { $gte: new Date().toISOString().slice(0, 10) },
      status: { $in: ['completed', 'pending', 'processing'] },
    });

    res.status(200).json({
      success: true,
      stats: { total, completed, failed, pending, processing, upcoming, drafts: pending + processing },
    });
  } catch (error: any) {
    console.error('Error in getAssignmentStats:', error?.message);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};

/** GET /api/assignments — newest first, light fields only. */
export const listAssignments = async (req: Request, res: Response): Promise<void> => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
  try {
    const [assignments, total] = await Promise.all([
      Assignment.find({})
        .sort({ createdAt: -1 })
        .limit(limit)
        .select('subject gradeLevel dueDate status totalQuestions totalMarks referenceFileName createdAt')
        .lean(),
      Assignment.countDocuments({}),
    ]);

    res.status(200).json({
      success: true,
      total,
      assignments: assignments.map((a) => ({
        id: String(a._id),
        subject: a.subject || 'Untitled assignment',
        gradeLevel: a.gradeLevel,
        dueDate: a.dueDate,
        status: a.status,
        totalQuestions: a.totalQuestions,
        totalMarks: a.totalMarks,
        referenceFileName: a.referenceFileName,
        createdAt: a.createdAt,
      })),
    });
  } catch (error: any) {
    console.error('Error in listAssignments:', error?.message);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
};
