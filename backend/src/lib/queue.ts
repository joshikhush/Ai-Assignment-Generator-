import { Queue, type ConnectionOptions } from 'bullmq';
import dotenv from 'dotenv';

dotenv.config();

// Parse the Redis URL into host/port/password so BullMQ uses its own
// bundled ioredis — avoids the dual-ioredis version TypeScript conflict.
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

export const assignmentQueue = new Queue('assignment-generation', {
  connection,
});

assignmentQueue.on('error', (err) => {
  console.error('❌ [Queue Error] BullMQ Queue encountered an error:', err);
});

console.log('✅ BullMQ Queue Initialized');