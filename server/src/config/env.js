import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { ApiError } from '../utils/ApiError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];
const DEFAULT_PROD_ORIGINS = ['https://trip-split-three-gamma.vercel.app'];

export function normalizeOrigin(raw = '') {
  return String(raw).trim().replace(/\/+$/, '');
}

function parseOriginList(rawValue = '') {
  return String(rawValue)
    .split(',')
    .map(normalizeOrigin)
    .filter((origin) => origin && origin !== '*');
}

function isLocalOrigin(origin = '') {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
}

/**
 * Resolves strict, credential-safe CORS origins for development vs. production.
 * Supports both CLIENT_ORIGIN and CLIENT_URL (including comma-separated lists).
 * Never emits '*' or allows localhost in production.
 */
export function resolveCorsConfig({
  nodeEnv = process.env.NODE_ENV || 'development',
  clientOriginEnv = process.env.CLIENT_ORIGIN || '',
  clientUrlEnv = process.env.CLIENT_URL || '',
} = {}) {
  const isProd = nodeEnv === 'production';
  const configured = [
    ...parseOriginList(clientOriginEnv),
    ...parseOriginList(clientUrlEnv),
  ];

  const candidateOrigins = isProd
    ? [...configured, ...DEFAULT_PROD_ORIGINS].filter((origin) => !isLocalOrigin(origin))
    : [...configured, ...DEFAULT_DEV_ORIGINS];

  const allowedOrigins = Array.from(new Set(candidateOrigins));
  const primaryClientOrigin =
    allowedOrigins[0] || (isProd ? DEFAULT_PROD_ORIGINS[0] : DEFAULT_DEV_ORIGINS[0]);

  return {
    isProd,
    allowedOrigins,
    primaryClientOrigin,
  };
}

export function createCorsOriginValidator(allowedOrigins = []) {
  const normalizedSet = new Set(allowedOrigins.map(normalizeOrigin).filter(Boolean));
  return (requestOrigin, callback) => {
    // Allow non-browser / server-to-server requests that have no Origin header
    if (!requestOrigin) {
      return callback(null, true);
    }
    const cleanOrigin = normalizeOrigin(requestOrigin);
    if (normalizedSet.has(cleanOrigin)) {
      return callback(null, cleanOrigin);
    }
    const err = new ApiError(403, `Origin ${cleanOrigin} is not allowed by CORS policy`, {
      code: 'CORS_FORBIDDEN',
    });
    return callback(err);
  };
}

const NODE_ENV = process.env.NODE_ENV || 'development';
const corsConfig = resolveCorsConfig({ nodeEnv: NODE_ENV });

export const env = {
  NODE_ENV,
  PORT: Number(process.env.PORT) || 5000,
  MONGODB_URI:
    process.env.MONGODB_URI ||
    (NODE_ENV === 'production' ? '' : 'mongodb://127.0.0.1:27017/tripsplit'),
  CLIENT_ORIGIN: corsConfig.primaryClientOrigin,
  CLIENT_URL: corsConfig.primaryClientOrigin,
  ALLOWED_ORIGINS: corsConfig.allowedOrigins,
  JWT_SECRET:
    process.env.JWT_SECRET ||
    (NODE_ENV === 'production'
      ? ''
      : 'tripsplit_fallback_dev_jwt_secret_please_override_in_env'),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  COOKIE_NAME: process.env.COOKIE_NAME || 'ts_auth_token',
  INVITE_SECRET:
    process.env.INVITE_SECRET ||
    (NODE_ENV === 'production'
      ? ''
      : 'tripsplit_fallback_dev_invite_hmac_secret_please_override_in_env'),
  SMTP_HOST: (process.env.SMTP_HOST || '').trim(),
  SMTP_PORT: Number(process.env.SMTP_PORT) || 587,
  SMTP_SECURE: (process.env.SMTP_SECURE || '').trim().toLowerCase(),
  SMTP_USER: (process.env.SMTP_USER || '').trim(),
  SMTP_PASS: (process.env.SMTP_PASS || '').trim(),
  SMTP_FROM: (process.env.SMTP_FROM || '').trim(),
  EMAIL_FROM_NAME: (process.env.EMAIL_FROM_NAME || 'Trip Split').trim(),
  RESEND_API_KEY: (process.env.RESEND_API_KEY || '').trim(),
  EMAIL_WEBHOOK_URL: (process.env.EMAIL_WEBHOOK_URL || '').trim(),
  EMAIL_WEBHOOK_SECRET: (process.env.EMAIL_WEBHOOK_SECRET || '').trim(),
  EMAIL_FROM: (process.env.EMAIL_FROM || '').trim(),
  AI_PROVIDER: (process.env.AI_PROVIDER || 'groq').trim().toLowerCase(),
  GROQ_API_KEY: (process.env.GROQ_API_KEY || '').trim(),
  GROQ_MODEL: (process.env.GROQ_MODEL || 'openai/gpt-oss-20b').trim(),
  GEMINI_API_KEY: (process.env.GEMINI_API_KEY || '').trim(),
  GEMINI_MODEL: (process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite').trim(),
  OLLAMA_BASE_URL: (process.env.OLLAMA_BASE_URL || 'http://localhost:11434').trim(),
  OLLAMA_MODEL: (process.env.OLLAMA_MODEL || 'llama3.2').trim(),
  AI_REQUEST_TIMEOUT_MS: Number(process.env.AI_REQUEST_TIMEOUT_MS) || 15000,
};

export function validateProductionEnv(targetEnv = env) {
  if (targetEnv.NODE_ENV !== 'production') return;
  if (!targetEnv.JWT_SECRET || targetEnv.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be set (minimum 32 characters) in production');
  }
  if (!targetEnv.INVITE_SECRET || targetEnv.INVITE_SECRET.length < 32) {
    throw new Error('INVITE_SECRET must be set (minimum 32 characters) in production');
  }
}
