import { Server } from 'socket.io';
import { createCorsOriginValidator, env, resolveCorsConfig } from '../config/env.js';
import { User } from '../models/User.js';
import { TripMember } from '../models/TripMember.js';
import { verifyAuthToken } from '../utils/auth.js';

let ioInstance = null;

function parseCookies(cookieHeader = '') {
  const cookies = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

export function initSocketServer(httpServer) {
  const corsConfig = resolveCorsConfig({
    nodeEnv: process.env.NODE_ENV || env.NODE_ENV,
    clientOriginEnv: process.env.CLIENT_ORIGIN,
    clientUrlEnv: process.env.CLIENT_URL,
  });
  const io = new Server(httpServer, {
    cors: {
      origin: createCorsOriginValidator(corsConfig.allowedOrigins),
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie || '');
      const token =
        cookies[env.COOKIE_NAME] || socket.handshake.auth?.token || null;

      if (!token) {
        return next(new Error('Authentication required for real-time updates'));
      }

      const decoded = verifyAuthToken(token);
      const user = await User.findById(decoded.sub).select('-passwordHash');
      if (!user) {
        return next(new Error('User not found'));
      }
      if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
        return next(new Error('Session invalidated'));
      }

      socket.user = user;
      next();
    } catch {
      next(new Error('Invalid or expired authentication token'));
    }
  });

  io.on('connection', async (socket) => {
    socket.on('error', (err) => {
      console.warn('[Socket.IO] Socket error:', err?.message || err);
    });

    socket.join(`user:${String(socket.user._id)}`);

    // Automatically subscribe socket to all active trips of the authenticated user
    try {
      const memberships = await TripMember.find({
        userId: socket.user._id,
        status: 'active',
      })
        .select('tripId')
        .lean();

      for (const m of memberships) {
        socket.join(`trip:${String(m.tripId)}`);
      }
    } catch {
      // Non-fatal; client can still emit trip:join
    }

    socket.on('trip:join', async (tripId, ack) => {
      try {
        if (!/^[0-9a-fA-F]{24}$/.test(String(tripId || ''))) {
          return ack?.({ ok: false, error: 'Invalid tripId' });
        }
        const member = await TripMember.findOne({
          tripId,
          userId: socket.user._id,
          status: 'active',
        }).select('_id');
        if (!member) {
          return ack?.({ ok: false, error: 'Forbidden' });
        }
        socket.join(`trip:${tripId}`);
        ack?.({ ok: true, room: `trip:${tripId}` });
      } catch {
        ack?.({ ok: false, error: 'Failed to join room' });
      }
    });

    socket.on('trip:leave', (tripId) => {
      if (tripId) socket.leave(`trip:${tripId}`);
    });
  });

  ioInstance = io;
  return io;
}

export function getIo() {
  return ioInstance;
}

export function emitToTrip(tripId, eventName, payload) {
  if (!ioInstance || !tripId) return;
  try {
    ioInstance.to(`trip:${String(tripId)}`).emit(eventName, payload);
  } catch (err) {
    console.warn('[Socket.IO] emitToTrip error:', err?.message || err);
  }
}

export function emitToUser(userId, eventName, payload) {
  if (!ioInstance || !userId) return;
  try {
    ioInstance.to(`user:${String(userId)}`).emit(eventName, payload);
  } catch (err) {
    console.warn('[Socket.IO] emitToUser error:', err?.message || err);
  }
}

export async function evictUserFromTripRoom(tripId, userId) {
  if (!ioInstance || !tripId || !userId) return;
  try {
    const room = `trip:${String(tripId)}`;
    const sockets = await ioInstance.in(room).fetchSockets();
    for (const sock of sockets) {
      if (String(sock.user?._id) === String(userId)) {
        sock.emit('trip:member_removed', { tripId: String(tripId) });
        sock.leave(room);
      }
    }
  } catch (err) {
    console.warn('[Socket.IO] evictUserFromTripRoom error:', err?.message || err);
  }
}

export async function evictTripRoom(tripId) {
  if (!ioInstance || !tripId) return;
  try {
    const room = `trip:${String(tripId)}`;
    ioInstance.to(room).emit('trip:deleted', { tripId: String(tripId) });
    ioInstance.in(room).socketsLeave(room);
  } catch (err) {
    console.warn('[Socket.IO] evictTripRoom error:', err?.message || err);
  }
}
