import { Queue } from 'bullmq';
import { redisConnection } from '../config/redis';

export const assignmentQueue = new Queue('assignment-generation', {
  connection: redisConnection,
});

assignmentQueue.on('error', (err) => {
  console.error('❌ [Queue Error] BullMQ Queue encountered an error:', err.message);
});

console.log('✅ BullMQ Queue Initialized');
