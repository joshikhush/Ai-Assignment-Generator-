import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Assignment from '../models/Assignment';
import { assignmentQueue } from '../lib/queue';
import { validateAssignmentInput } from '../lib/validation';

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

  try {
    const saved = await new Assignment({ ...input, status: 'pending' }).save();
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
