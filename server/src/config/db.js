import mongoose from 'mongoose';
import { env } from './env.js';

export function validateDatabaseUri(uri, nodeEnv = env.NODE_ENV) {
  if (!uri || !String(uri).trim()) {
    throw new Error('MONGODB_URI environment variable is required to connect to MongoDB');
  }
  if (nodeEnv === 'production' && /127\.0\.0\.1|localhost/i.test(uri)) {
    throw new Error(
      'Production environment cannot fall back to localhost MongoDB. Set MONGODB_URI to your MongoDB Atlas URI.'
    );
  }
}

export async function connectDatabase(uri = env.MONGODB_URI) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  validateDatabaseUri(uri);
  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(uri, {
    autoIndex: true,
    serverSelectionTimeoutMS: 10000,
  });

  return conn.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
