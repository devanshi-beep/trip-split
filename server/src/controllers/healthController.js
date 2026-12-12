import mongoose from 'mongoose';

const READY_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

export function getHealth(_req, res) {
  const dbState = READY_STATES[mongoose.connection.readyState] || 'unknown';
  res.status(200).json({
    success: true,
    data: {
      service: 'trip-split-api',
      status: 'ok',
      database: dbState,
      timestamp: new Date().toISOString(),
    },
  });
}
