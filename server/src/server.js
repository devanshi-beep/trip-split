import http from 'http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env, validateProductionEnv } from './config/env.js';
import { initSocketServer } from './socket/index.js';

async function startServer() {
  try {
    validateProductionEnv();
    await connectDatabase(env.MONGODB_URI);
    console.log('Connected to MongoDB');

    const app = createApp();
    const httpServer = http.createServer(app);
    initSocketServer(httpServer);

    httpServer.on('error', (err) => {
      console.error('HTTP server error:', err?.message || err);
    });

    httpServer.listen(env.PORT, () => {
      console.log(`Trip Split API + Socket.IO listening on http://localhost:${env.PORT}`);
    });

    let shuttingDown = false;
    const shutdown = async (signal = 'SIGTERM') => {
      if (shuttingDown) return;
      shuttingDown = true;
      console.log(`Received ${signal}; shutting down gracefully...`);
      const forceTimer = setTimeout(() => {
        console.warn('Force-exiting after graceful shutdown timeout.');
        process.exit(0);
      }, 8000);
      forceTimer.unref?.();

      try {
        await disconnectDatabase();
      } catch (err) {
        console.error('Error during database disconnect:', err?.message || err);
      }
      httpServer.close(() => {
        clearTimeout(forceTimer);
        process.exit(0);
      });
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    console.error('Failed to start server:', err?.message || err);
    process.exit(1);
  }
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason instanceof Error ? reason.stack || reason.message : reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err instanceof Error ? err.stack || err.message : err);
  if (err?.code === 'EADDRINUSE' || err?.code === 'EACCES') {
    process.exit(1);
  }
});

startServer();
