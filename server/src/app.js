import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import morgan from 'morgan';
import { createCorsOriginValidator, env, resolveCorsConfig } from './config/env.js';
import apiRoutes from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { ApiError } from './utils/ApiError.js';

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

  const allowedOriginSet = new Set(corsConfig.allowedOrigins);
  const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

  // Guard cookie-authenticated mutations against cross-site form/simple-request CSRF
  app.use((req, _res, next) => {
    if (safeMethods.has(req.method)) return next();
    const hasSessionCookie = Boolean(req.cookies?.[env.COOKIE_NAME]);
    if (!hasSessionCookie) return next();

    const originHeader = req.headers.origin;
    const refererHeader = req.headers.referer;
    let sourceOrigin = originHeader || '';
    if (!sourceOrigin && refererHeader) {
      try {
        sourceOrigin = new URL(refererHeader).origin;
      } catch {
        sourceOrigin = '';
      }
    }

    if (sourceOrigin) {
      const normalized = sourceOrigin.trim().replace(/\/+$/, '');
      if (!allowedOriginSet.has(normalized)) {
        return next(
          new ApiError(403, 'Cross-site state-changing request rejected', {
            code: 'CSRF_ORIGIN_FORBIDDEN',
          })
        );
      }
    }
    return next();
  });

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

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: nodeEnv === 'test' ? 5000 : 400,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please slow down and try again shortly.',
      },
    },
  });

  const ocrLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: nodeEnv === 'test' ? 500 : 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many receipt scan requests. Please wait a few minutes.',
      },
    },
  });

  const inviteLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: nodeEnv === 'test' ? 500 : 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many invitation lookups. Please try again shortly.',
      },
    },
  });

  const aiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: nodeEnv === 'test' ? 500 : 35,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many TripMate AI requests. Please pause briefly to stay within free-tier limits.',
      },
    },
  });

  const passwordResetLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: nodeEnv === 'test' ? 500 : 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many password reset attempts. Please wait a few minutes before retrying.',
      },
    },
  });

  app.use('/api', apiLimiter);
  app.use('/api/auth/forgot-password', passwordResetLimiter);
  app.use('/api/auth/reset-password', passwordResetLimiter);
  app.use('/api/auth', authLimiter);
  app.use('/api/expenses/parse-receipt', ocrLimiter);
  app.use('/api/invites', inviteLimiter);
  app.use('/api/ai', aiLimiter);
  app.use('/api', apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
