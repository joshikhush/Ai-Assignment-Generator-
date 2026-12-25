import { Router } from 'express';
import { createAssignment, deleteAssignment, getAssignmentStats, getAssignmentStatus, listAssignments } from '../controllers/assignmentController';
import { handleUpload } from '../lib/upload';

const router = Router();

// GET /api/assignments — list, newest first
router.get('/', listAssignments);

// POST /api/assignments/create — JSON body, or multipart with "payload" (JSON) + optional "file"
router.post('/create', handleUpload, createAssignment);

// GET /api/assignments/stats — dashboard statistics
router.get('/stats', getAssignmentStats);

// GET /api/assignments/:id/status
router.get('/:id/status', getAssignmentStatus);

// DELETE /api/assignments/:id
router.delete('/:id', deleteAssignment);

export default router;
