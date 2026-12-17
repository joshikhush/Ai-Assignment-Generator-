import 'dotenv/config';
import type { ConnectionOptions } from 'bullmq';

// Shared Redis connection settings for the BullMQ queue and worker.
// We parse the URL into host/port/password so BullMQ uses its own bundled
// ioredis (avoids the dual-ioredis TypeScript conflict).
if (!process.env.REDIS_URL) {
  throw new Error('REDIS_URL is not set. Add it to backend/.env (see .env.example).');
}

const redisUrl = new URL(process.env.REDIS_URL);

export const redisConnection: ConnectionOptions = {
  host: redisUrl.hostname,
  port: Number(redisUrl.port) || 6379,
  password: redisUrl.password ? decodeURIComponent(redisUrl.password) : undefined,
  username: redisUrl.username || undefined,
  tls: redisUrl.protocol === 'rediss:' ? { rejectUnauthorized: false } : undefined,
  maxRetriesPerRequest: null,
  family: 4, // Force IPv4: avoids hanging connections on Node >= 18
  keepAlive: 10000, // Keeps idle Upstash connections alive (prevents ECONNRESET)
};
