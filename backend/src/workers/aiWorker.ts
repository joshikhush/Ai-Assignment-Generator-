import 'dotenv/config';
import { Worker, Job } from 'bullmq';
import { GoogleGenerativeAI } from '@google/generative-ai';
import Assignment from '../models/Assignment';
import { getIO } from '../lib/socket';
import { redisConnection } from '../config/redis';
import { debugLog } from '../lib/logger';
import { buildPrompt, type PromptInput } from '../lib/prompt';
import { validateGeneratedPaper } from '../lib/validation';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY as string);

// Try each model in order until one answers. gemini-2.0-flash is retired
// (404), so 2.5-flash goes first. Override with GEMINI_MODELS="a,b,c".
const MODELS = (process.env.GEMINI_MODELS || 'gemini-2.5-flash,gemini-flash-latest')
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);

// One initial attempt + one retry when the AI output is invalid.
const MAX_ATTEMPTS = 2;

export interface GenerationJobData {
  assignmentId: string;
  promptData: PromptInput;
}

/** Calls Gemini, falling through the model list if one errors. Returns raw text. */
type InlineFile = { mimeType: string; data: Buffer };

const callGemini = async (prompt: string, attachment?: InlineFile): Promise<string> => {
  const parts = attachment
    ? [{ inlineData: { mimeType: attachment.mimeType, data: attachment.data.toString('base64') } }, { text: prompt }]
    : [{ text: prompt }];
  let lastError: any;
  for (const modelName of MODELS) {
    try {
      const model = genAI.getGenerativeModel(
        { model: modelName, generationConfig: { responseMimeType: 'application/json' } },
        { timeout: 90_000 }, // don't let a hung model block the job forever
      );
      const result = await model.generateContent({ contents: [{ role: 'user', parts }] });
      const response = result.response;
      if (!response.candidates || response.candidates.length === 0) {
        throw new Error('Gemini returned no candidates (possible safety block)');
      }
      debugLog(`[Worker] 📥 Response from ${modelName}`);
      return response.text();
    } catch (err: any) {
      lastError = err;
      console.warn(`[Worker] ⚠️ Model ${modelName} failed: ${err?.message}`);
    }
  }
  throw new Error(`All Gemini models failed. Last error: ${lastError?.message || 'unknown'}`);
};

/** Parses AI text into JSON; strips markdown fences as a backup to JSON mode. */
const parseAiJson = (text: string): unknown => {
  let cleaned = text.trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (fence?.[1]) cleaned = fence[1].trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new Error('AI response was not valid JSON.');
  }
};

// .lean() returns BSON Binary for Buffer fields; unwrap it to the real bytes.
const toBuffer = (raw: any): Buffer =>
  Buffer.isBuffer(raw) ? raw : Buffer.from(raw?.buffer ?? raw);

const notify = (assignmentId: string, event: string, payload: object) => {
  try {
    getIO().to(assignmentId).emit(event, { assignmentId, ...payload });
  } catch (socketError: any) {
    console.error(`[Worker] ⚠️ Socket emit "${event}" failed:`, socketError?.message);
  }
};

/** Generates, validates and saves one paper. Exported separately so it can be tested without Redis. */
export const processGeneration = async (data: GenerationJobData): Promise<void> => {
    const assignmentId = String(data.assignmentId);
    debugLog('[Worker] Job data:', JSON.stringify(data.promptData, null, 2));

    try {
      const assignment = await Assignment.findByIdAndUpdate(assignmentId, { status: 'processing' }, { returnDocument: 'after' })
        .select('+referenceText +referenceFile')
        .lean();
      if (!assignment) throw new Error('Assignment no longer exists.');

      // Uploaded reference material lives in MongoDB, not in the Redis job.
      const attachment = assignment.referenceFile?.data
        ? { mimeType: assignment.referenceFile.mimeType, data: toBuffer(assignment.referenceFile.data) }
        : undefined;
      const promptData: PromptInput = {
        ...data.promptData,
        referenceText: assignment.referenceText || undefined,
        hasAttachment: Boolean(attachment),
      };

      let lastError = '';
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
          const prompt = buildPrompt(promptData, lastError || undefined);
          const text = await callGemini(prompt, attachment);
          debugLog(`[Worker] 📄 Raw AI text (attempt ${attempt}):`, text);

          const check = validateGeneratedPaper(parseAiJson(text), promptData);
          if (!check.ok) throw new Error(check.error);

          await Assignment.findByIdAndUpdate(assignmentId, {
            status: 'completed',
            generatedPaper: check.paper,
          });
          console.log(`[Worker] ✅ Generated and saved assignment ${assignmentId} (attempt ${attempt})`);
          notify(assignmentId, 'assignment-completed', { success: true, generatedPaper: check.paper });
          return;
        } catch (err: any) {
          lastError = err?.message || 'Unknown error';
          console.warn(`[Worker] ⚠️ Attempt ${attempt}/${MAX_ATTEMPTS} failed for ${assignmentId}: ${lastError}`);
        }
      }

      throw new Error(`Could not generate a valid paper after ${MAX_ATTEMPTS} attempts. ${lastError}`);
    } catch (error: any) {
      const message = error?.message || 'Unknown error occurred during AI generation';
      console.error(`[Worker] ❌ Failed to generate paper for ${assignmentId}: ${message}`);

      await Assignment.findByIdAndUpdate(assignmentId, {
        status: 'failed',
        generatedPaper: { error: message },
      }).catch((dbErr) => console.error('[Worker] Could not mark assignment failed:', dbErr?.message));

      notify(assignmentId, 'assignment:failed', { success: false, error: message });
      throw error;
    }
};

export const aiWorker = new Worker<GenerationJobData>(
  'assignment-generation',
  async (job: Job<GenerationJobData>) => {
    console.log(`[Worker] 🚀 Picked up job ${job.id} for assignment ${job.data.assignmentId}`);
    await processGeneration(job.data);
  },
  { connection: redisConnection },
);

aiWorker.on('ready', () => {
  console.log('👷 AI Worker is awake and listening for assigned tasks...');
});

// Catch worker errors so they can't crash the whole backend.
aiWorker.on('error', (err) => {
  console.error('❌ [Worker Error] BullMQ encountered an error:', err.message);
});

aiWorker.on('failed', (job, err) => {
  console.error(`❌ [Worker] Job ${job?.id} failed: ${err.message}`);
});
