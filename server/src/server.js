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

    httpServer.listen(env.PORT, () => {
      console.log(`Trip Split API + Socket.IO listening on http://localhost:${env.PORT}`);
    });

    const shutdown = async () => {
      await disconnectDatabase();
      httpServer.close(() => process.exit(0));
    };
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  } catch (err) {
    console.error('Failed to start server:', err?.message || err);
    process.exit(1);
  }
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason instanceof Error ? reason.message : reason);
});

startServer();
