import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { PDFParse } from 'pdf-parse';
import { MAX_REFERENCE_CHARS } from './prompt';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB

const TEXT_TYPES = ['text/plain'];
const PDF_TYPES = ['application/pdf'];
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_TYPES = [...TEXT_TYPES, ...PDF_TYPES, ...IMAGE_TYPES];

const multerUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) cb(null, true);
    else cb(new UploadError('Unsupported file type. Please upload a PDF, TXT, JPEG, PNG or WEBP file.'));
  },
}).single('file');

class UploadError extends Error {}

/**
 * Accepts an optional "file" plus the assignment fields. For multipart requests the
 * fields arrive as a JSON string in "payload"; plain JSON bodies still work too.
 */
export const handleUpload = (req: Request, res: Response, next: NextFunction) => {
  multerUpload(req, res, (err: unknown) => {
    if (err) {
      const message =
        err instanceof multer.MulterError
          ? err.code === 'LIMIT_FILE_SIZE'
            ? 'File is too large. The maximum size is 10MB.'
            : `Upload error: ${err.message}`
          : err instanceof UploadError
            ? err.message
            : 'Could not read the uploaded file.';
      res.status(400).json({ success: false, message, errors: [message] });
      return;
    }

    if (typeof req.body?.payload === 'string') {
      try {
        req.body = JSON.parse(req.body.payload);
      } catch {
        res.status(400).json({ success: false, message: 'Invalid request body.', errors: ['Invalid request body.'] });
        return;
      }
    }
    next();
  });
};

export interface ReferenceMaterial {
  fileName: string;
  /** Extracted text (TXT and text-based PDFs). */
  text?: string;
  /** Raw file for Gemini to read directly (images and scanned PDFs with no text layer). */
  inline?: { mimeType: string; data: Buffer };
}

/** Turns the uploaded file into prompt material. Throws UploadError with a user-facing message. */
export const extractReference = async (file: Express.Multer.File): Promise<ReferenceMaterial> => {
  const fileName = file.originalname.slice(0, 200);

  if (TEXT_TYPES.includes(file.mimetype)) {
    const text = file.buffer.toString('utf8').trim();
    if (!text) throw new UploadError('The uploaded text file is empty.');
    return { fileName, text: text.slice(0, MAX_REFERENCE_CHARS) };
  }

  if (PDF_TYPES.includes(file.mimetype)) {
    const parser = new PDFParse({ data: new Uint8Array(file.buffer) });
    try {
      const result = await parser.getText();
      const text = result.text.replace(/\n{3,}/g, '\n\n').trim();
      // Scanned PDFs have no text layer; let Gemini read the PDF itself instead.
      if (text.replace(/\s|--\s*\d+\s*of\s*\d+\s*--/g, '').length < 20) {
        return { fileName, inline: { mimeType: 'application/pdf', data: file.buffer } };
      }
      return { fileName, text: text.slice(0, MAX_REFERENCE_CHARS) };
    } catch {
      throw new UploadError('Could not read that PDF. It may be corrupted or password-protected.');
    } finally {
      await parser.destroy().catch(() => undefined);
    }
  }

  // Images can't be turned into text here, so Gemini reads them directly.
  return { fileName, inline: { mimeType: file.mimetype, data: file.buffer } };
};

export { UploadError };
