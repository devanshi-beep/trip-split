import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import morgan from 'morgan';
import { createCorsOriginValidator, env, resolveCorsConfig } from './config/env.js';
import apiRoutes from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp({
  nodeEnv = env.NODE_ENV,
  clientOriginEnv = process.env.CLIENT_ORIGIN,
  clientUrlEnv = process.env.CLIENT_URL,
} = {}) {
  const app = express();

  // Render & Vercel sit behind reverse proxies terminating TLS
  app.set('trust proxy', 1);

  const corsConfig = resolveCorsConfig({
    nodeEnv,
    clientOriginEnv,
    clientUrlEnv,
  });

  const corsOptions = {
    origin: createCorsOriginValidator(corsConfig.allowedOrigins),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
  };

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  if (nodeEnv === 'development') {
    app.use(morgan('dev'));
  }

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: nodeEnv === 'test' ? 2000 : 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many authentication attempts. Please try again shortly.',
      },
    },
  });

  app.use('/api/auth', authLimiter);
  app.use('/api', apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
