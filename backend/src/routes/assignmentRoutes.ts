import { Router } from 'express';
import { createAssignment, getAssignmentStatus, listAssignments } from '../controllers/assignmentController';
import { handleUpload } from '../lib/upload';

const router = Router();

// GET /api/assignments — list, newest first
router.get('/', listAssignments);

// POST /api/assignments/create — JSON body, or multipart with "payload" (JSON) + optional "file"
router.post('/create', handleUpload, createAssignment);

// GET /api/assignments/:id/status
router.get('/:id/status', getAssignmentStatus);

export default router;
