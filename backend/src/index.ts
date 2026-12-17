// Load .env before anything else reads process.env
import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import http from 'http';
import cors from 'cors';
import assignmentRoutes from './routes/assignmentRoutes';
import './workers/aiWorker';
import { initSocket } from './lib/socket';
import { debugLog } from './lib/logger';
import { allowedOrigins } from './config/cors';

// Initialize the Express router and underlying HTTP server for WebSockets
const app = express();
const server = http.createServer(app);

// Start our real-time notification server
initSocket(server);

const PORT = process.env.PORT || 5000;

// Middleware (Helpers)
app.use(cors({ origin: allowedOrigins })); // Only our frontend(s) may call the API
app.use(express.json()); // Tells Express to parse incoming JSON data from our Create Form

// Request logger (development only)
app.use((req, _res, next) => {
  debugLog(`[Backend] 📥 ${req.method} ${req.url}`);
  next();
});

// Base Route (Just to check if the server is alive)
app.get('/', (req, res) => {
  res.send('VedaAI Backend is running!');
});

// Assignment API Routes
app.use('/api/assignments', assignmentRoutes);

// Malformed JSON and other unhandled errors -> JSON response instead of an HTML page
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const status = err?.status || err?.statusCode || 500;
  if (status >= 500) console.error('[Backend] Unhandled error:', err?.message);
  res.status(status).json({
    success: false,
    message: status === 400 ? 'Invalid request body.' : status < 500 ? err.message : 'Internal Server Error',
  });
});

// Connect to MongoDB and start the server
const startServer = async () => {
  try {
    // 1. Connect to the database using the URL from .env
    console.log('Connecting to MongoDB...');
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!mongoUri) throw new Error('MONGO_URI is not set. Add it to backend/.env (see .env.example).');
    await mongoose.connect(mongoUri);
    console.log('✅ Successfully connected to MongoDB');

    // 2. Start listening for network requests (and WebSockets!)
    server.listen(PORT, () => {
      console.log(`🚀 Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error('❌ Failed to start the server:', error);
  }
};

startServer();
