import { Worker, Job, type ConnectionOptions } from 'bullmq';
import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';
import Assignment from '../models/Assignment';
import { getIO } from '../lib/socket';

dotenv.config();

// 1. Same Redis Connection we used for the Queue
const redisUrl = new URL(process.env.REDIS_URL as string);

const connection: ConnectionOptions = {
  host: redisUrl.hostname,
  port: Number(redisUrl.port) || 6379,
  password: redisUrl.password || undefined,
  username: redisUrl.username || undefined,
  tls: redisUrl.protocol === 'rediss:' ? { rejectUnauthorized: false } : undefined,
  maxRetriesPerRequest: null,
  family: 4, // Add this line! Fixes hanging Redis connections on Node >= 18 by forcing IPv4
  keepAlive: 10000, // Important for Upstash: Keeps idle connections alive to prevent ECONNRESET
};

// 2. Initialize Google Gemini AI Service
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY as string);

// 3. The Actual Worker Process
export const aiWorker = new Worker('assignment-generation', async (job: Job) => {
  console.log(`[Worker] 🚀 Picked up job ${job.id} for Assignment ${job.data.assignmentId}`);
  console.log(`[Worker] Data:`, JSON.stringify(job.data, null, 2));

  const { assignmentId, promptData } = job.data;

  try {
    // Tell the database we are officially processing it (optional, but good practice)
    console.log(`[Worker] 📝 Setting status to 'processing' for ${assignmentId}`);
    await Assignment.findByIdAndUpdate(assignmentId, { status: 'processing' });

    // 4. Construct the prompt for Gemini
    const promptMessage = `
      You are an expert teacher. Generate an exact JSON response for a test paper.
      Subject / Info: ${promptData.additionalInfo}
      Questions Required: ${promptData.totalQuestions} questions in total.
      Marks: ${promptData.totalMarks} total marks.
      Types of questions: ${JSON.stringify(promptData.questionTypes)}
      
      Output ONLY raw JSON format matching this structure:
      {
        "paper": [
          { "type": "MCQ", "question": "...", "options": ["A", "B", "C", "D"], "answer": "...", "marks": 1 },
          { "type": "Subjective", "question": "...", "answer": "...", "marks": 5 }
        ]
      }
    `;

    // 5. Ask Gemini to generate it
    console.log(`[Worker] 🤖 Calling Gemini AI...`);
    
    // Try each model in order until one answers. gemini-2.0-flash is retired
    // (404), so 2.5-flash goes first. Override with GEMINI_MODELS="a,b,c".
    const models = (process.env.GEMINI_MODELS || 'gemini-2.5-flash,gemini-flash-latest')
      .split(',').map((m) => m.trim()).filter(Boolean);
    let result;
    let lastError: any;
    for (const modelName of models) {
      try {
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: { responseMimeType: 'application/json' },
        }, { timeout: 90_000 }); // don't let a hung model block the job forever
        result = await model.generateContent(promptMessage);
        break;
      } catch (modelError: any) {
        lastError = modelError;
        console.warn(`[Worker] ⚠️ Model ${modelName} failed: ${modelError.message}`);
      }
    }
    if (!result) throw lastError || new Error('No Gemini model available');

    const response = await result.response;

    console.log(`[Worker] 📥 Received response from Gemini`);

    if (!response.candidates || response.candidates.length === 0) {
      console.error(`[Worker] ❌ Gemini returned no candidates. Full response:`, JSON.stringify(response, null, 2));
      throw new Error("Gemini returned no candidates (possible safety block)");
    }

    // 6. Parse the response into readable JSON
    let text = response.text();
    console.log(`[Worker] 📄 Raw AI Text:`, text);

    // Backup: remove markdown fences in case the model ignores responseMimeType
    const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (codeBlockMatch && codeBlockMatch[1]) {
      text = codeBlockMatch[1].trim();
    }

    let generatedJson = JSON.parse(text || '{}');
    console.log(`[Worker] 🏆 Successfully parsed JSON`);

    // 7. Save the completed paper back into MongoDB!
    await Assignment.findByIdAndUpdate(assignmentId, {
      status: 'completed',
      generatedPaper: generatedJson,
    });

    console.log(`[Worker] ✅ Successfully generated and saved Assignment ${assignmentId}`);

    // 8. Ping the active user via WebSockets so their browser automatically updates!
    try {
      const io = getIO();
      // We only broadcast to the specific "room" that matches the assignmentId
      io.to(assignmentId).emit('assignment-completed', {
        success: true,
        assignmentId,
        generatedPaper: generatedJson,
      });
      console.log(`[Worker] 📡 Real-time notification sent to frontend for ${assignmentId}`);
    } catch (socketError) {
      console.error(`[Worker] ⚠️ Socket ping failed:`, socketError);
    }

  } catch (error: any) {
    console.error(`[Worker] ❌ Failed to generate paper for ${assignmentId}:`, error);

    // If anything fails (like AI server is down), mark the paper as failed in DB
    await Assignment.findByIdAndUpdate(assignmentId, {
      status: 'failed',
      generatedPaper: { error: error?.message || 'Unknown error occurred during AI generation' }
    });

    throw error;
  }
}, { connection });

// Log when the worker starts listening
aiWorker.on('ready', () => {
  console.log('👷 AI Worker is awake and listening for assigned tasks...');
});

// VERY IMPORTANT: Catch worker errors to prevent the entire backend from crashing!
aiWorker.on('error', (err) => {
  console.error('❌ [Worker Error] BullMQ encountered an error:', err);
});

aiWorker.on('failed', (job, err) => {
  console.error(`❌ [Worker Error] Job ${job?.id} failed with error:`, err);
});
