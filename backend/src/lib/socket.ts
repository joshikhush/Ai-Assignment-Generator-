import { Server } from 'socket.io';
import http from 'http';
import { allowedOrigins } from '../config/cors';
import { debugLog } from './logger';

let io: Server;

export const initSocket = (server: http.Server) => {
  io = new Server(server, {
    cors: {
      origin: allowedOrigins,
      methods: ["GET", "POST"]
    }
  });

  io.on('connection', (socket) => {
    debugLog(`📡 New WebSocket connection: ${socket.id}`);
    
    // Allow the frontend to subscribe/listen for a specific assignment ID
    socket.on('join-assignment', (assignmentId) => {
      if (typeof assignmentId !== 'string') return;
      socket.join(assignmentId);
      debugLog(`[Socket] User joined room to wait for Assignment: ${assignmentId}`);
    });

    socket.on('disconnect', () => {
      debugLog(`[Socket] User disconnected: ${socket.id}`);
    });
  });

  return io;
};

// Export a helper so our AI Worker can easily ping the frontend from anywhere
export const getIO = () => {
  if (!io) {
    throw new Error('Socket.io has not been initialized yet!');
  }
  return io;
};
