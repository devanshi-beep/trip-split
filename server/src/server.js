import http from 'http';
import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { initSocketServer } from './socket/index.js';

async function startServer() {
  try {
    await connectDatabase(env.MONGODB_URI);
    console.log('Connected to MongoDB');

    const app = createApp();
    const httpServer = http.createServer(app);
    initSocketServer(httpServer);

    httpServer.listen(env.PORT, () => {
      console.log(`Trip Split API + Socket.IO listening on http://localhost:${env.PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
