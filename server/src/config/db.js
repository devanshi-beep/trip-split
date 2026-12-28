import mongoose from 'mongoose';
import { env } from './env.js';

const HOST_TOKEN_REGEX = /^(?:localhost(?::\d+)?|[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+(?::\d+)?)$/;

function isHostList(segment = '') {
  if (!segment) return false;
  return segment.split(',').every((host) => HOST_TOKEN_REGEX.test(host));
}

function encodeMongoCredential(value = '') {
  // Preserve already-valid %XX escape sequences while percent-encoding reserved
  // URI characters (such as :, /, ?, #, [, ], @, %, spaces) in credentials.
  return String(value).replace(/%[0-9A-Fa-f]{2}|[^A-Za-z0-9\-_.!~*'()]/g, (token) => {
    if (token.startsWith('%') && token.length === 3) {
      return token;
    }
    return encodeURIComponent(token);
  });
}

export function normalizeDatabaseUri(rawUri) {
  let uri = String(rawUri || '').trim();
  if ((uri.startsWith('"') && uri.endsWith('"')) || (uri.startsWith("'") && uri.endsWith("'"))) {
    uri = uri.slice(1, -1).trim();
  }

  if (/<username>|<password>|<db_password>|<cluster>/i.test(uri)) {
    throw new Error(
      'MONGODB_URI still contains placeholder text (<username>, <password>, or <cluster>). Replace it with your MongoDB Atlas credentials.'
    );
  }

  const match = uri.match(/^(mongodb(?:\+srv)?):\/\/(.+)$/i);
  if (!match) {
    return uri;
  }

  const protocol = match[1].toLowerCase();
  const rest = match[2];

  // Find the '@' delimiter right before the host[:port] list so unescaped '@', '/', '?', '#', or ':'
  // inside a database password are encoded safely without corrupting the host or query string.
  let splitAtIndex = -1;
  for (let i = rest.length - 1; i >= 0; i -= 1) {
    if (rest[i] !== '@') continue;
    const afterAt = rest.slice(i + 1);
    const hostEnd = afterAt.search(/[/?#]/);
    const hostCandidate = hostEnd === -1 ? afterAt : afterAt.slice(0, hostEnd);
    if (isHostList(hostCandidate)) {
      splitAtIndex = i;
      break;
    }
  }

  if (splitAtIndex === -1) {
    return `${protocol}://${rest}`;
  }

  const userInfo = rest.slice(0, splitAtIndex);
  const hostAndRest = rest.slice(splitAtIndex + 1);
  const colonIndex = userInfo.indexOf(':');

  if (colonIndex === -1) {
    return `${protocol}://${encodeMongoCredential(userInfo)}@${hostAndRest}`;
  }

  const username = userInfo.slice(0, colonIndex);
  const password = userInfo.slice(colonIndex + 1);
  return `${protocol}://${encodeMongoCredential(username)}:${encodeMongoCredential(password)}@${hostAndRest}`;
}

export function validateDatabaseUri(uri, nodeEnv = env.NODE_ENV) {
  const normalized = normalizeDatabaseUri(uri);
  if (!normalized) {
    throw new Error('MONGODB_URI environment variable is required to connect to MongoDB');
  }
  if (nodeEnv === 'production' && /127\.0\.0\.1|localhost/i.test(normalized)) {
    throw new Error(
      'Production environment cannot fall back to localhost MongoDB. Set MONGODB_URI to your MongoDB Atlas URI.'
    );
  }
  return normalized;
}

export async function cleanupLegacyUserIndexes(connection = mongoose.connection) {
  try {
    const db = connection?.db;
    if (!db) return;
    const collections = await db.listCollections({ name: 'users' }).toArray();
    if (collections.length === 0) return;

    const usersCollection = db.collection('users');
    const indexes = await usersCollection.indexes();
    for (const index of indexes) {
      if (
        index.name &&
        index.name !== '_id_' &&
        index.key &&
        Object.prototype.hasOwnProperty.call(index.key, 'username')
      ) {
        await usersCollection.dropIndex(index.name);
      }
    }
  } catch (err) {
    if (err?.code !== 26 && err?.code !== 27) {
      console.warn('Could not inspect/drop legacy users index:', err.message);
    }
  }
}

let listenersAttached = false;

export async function connectDatabase(uri = env.MONGODB_URI) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const normalizedUri = validateDatabaseUri(uri);
  mongoose.set('strictQuery', true);

  if (!listenersAttached) {
    listenersAttached = true;
    mongoose.connection.on('error', (err) => {
      console.error('[MongoDB] Connection error:', err?.message || err);
    });
    mongoose.connection.on('disconnected', () => {
      console.warn('[MongoDB] Connection disconnected; driver will attempt auto-reconnect.');
    });
  }

  const conn = await mongoose.connect(normalizedUri, {
    autoIndex: true,
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
  });

  await cleanupLegacyUserIndexes(conn.connection);

  return conn.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
