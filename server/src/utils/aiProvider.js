import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

export const SUPPORTED_AI_PROVIDERS = ['groq', 'gemini', 'ollama'];

const DEFAULT_TIMEOUT_MS = 15000;
const MAX_COMPLETION_TOKENS = 1500;

/**
 * Resolves AI provider config dynamically from environment variables
 * without ever switching silently to paid tiers or falling back across providers.
 */
export function resolveAiConfig(override = {}) {
  const provider = String(
    override.provider ?? process.env.AI_PROVIDER ?? env.AI_PROVIDER ?? 'groq'
  )
    .trim()
    .toLowerCase();

  const groqApiKey = String(
    override.groqApiKey ?? process.env.GROQ_API_KEY ?? env.GROQ_API_KEY ?? ''
  ).trim();
  const groqModel = String(
    override.groqModel ?? process.env.GROQ_MODEL ?? env.GROQ_MODEL ?? 'openai/gpt-oss-20b'
  ).trim();

  const geminiApiKey = String(
    override.geminiApiKey ?? process.env.GEMINI_API_KEY ?? env.GEMINI_API_KEY ?? ''
  ).trim();
  const geminiModel = String(
    override.geminiModel ?? process.env.GEMINI_MODEL ?? env.GEMINI_MODEL ?? 'gemini-2.5-flash-lite'
  ).trim();

  const ollamaBaseUrl = String(
    override.ollamaBaseUrl ??
      process.env.OLLAMA_BASE_URL ??
      env.OLLAMA_BASE_URL ??
      'http://localhost:11434'
  )
    .trim()
    .replace(/\/+$/, '');
  const ollamaModel = String(
    override.ollamaModel ?? process.env.OLLAMA_MODEL ?? env.OLLAMA_MODEL ?? 'llama3.2'
  ).trim();

  const timeoutMs = Number(
    override.timeoutMs ?? process.env.AI_REQUEST_TIMEOUT_MS ?? env.AI_REQUEST_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS
  );

  return {
    provider,
    groqApiKey,
    groqModel,
    geminiApiKey,
    geminiModel,
    ollamaBaseUrl,
    ollamaModel,
    timeoutMs: Number.isFinite(timeoutMs) && timeoutMs >= 1000 ? timeoutMs : DEFAULT_TIMEOUT_MS,
  };
}

export function getAiStatus(override = {}) {
  const cfg = resolveAiConfig(override);
  if (!SUPPORTED_AI_PROVIDERS.includes(cfg.provider)) {
    return {
      provider: cfg.provider,
      model: null,
      configured: false,
      freeTierOnly: true,
      message: `Unsupported AI_PROVIDER "${cfg.provider}". Choose one of: groq, gemini, ollama.`,
    };
  }

  if (cfg.provider === 'groq') {
    const configured = Boolean(cfg.groqApiKey && cfg.groqModel);
    return {
      provider: 'groq',
      model: cfg.groqModel || null,
      configured,
      freeTierOnly: true,
      message: configured
        ? `Ready (${cfg.groqModel} via Groq free tier)`
        : 'GROQ_API_KEY is not configured on this server.',
    };
  }

  if (cfg.provider === 'gemini') {
    const configured = Boolean(cfg.geminiApiKey && cfg.geminiModel);
    return {
      provider: 'gemini',
      model: cfg.geminiModel || null,
      configured,
      freeTierOnly: true,
      message: configured
        ? `Ready (${cfg.geminiModel} via Gemini free tier)`
        : 'GEMINI_API_KEY is not configured on this server.',
    };
  }

  const configured = Boolean(cfg.ollamaBaseUrl && cfg.ollamaModel);
  return {
    provider: 'ollama',
    model: cfg.ollamaModel || null,
    configured,
    freeTierOnly: true,
    message: configured
      ? `Ready (${cfg.ollamaModel} via local Ollama at ${cfg.ollamaBaseUrl})`
      : 'OLLAMA_MODEL or OLLAMA_BASE_URL is not configured.',
  };
}

function buildProviderHttpError(provider, status, bodyText = '', retryAfterHeader = null) {
  const lowered = String(bodyText || '').toLowerCase();

  if (status === 429 || lowered.includes('rate limit') || lowered.includes('quota')) {
    const retryAfterSec = retryAfterHeader ? Number(retryAfterHeader) : null;
    const retryHint =
      Number.isFinite(retryAfterSec) && retryAfterSec > 0
        ? ` Please wait ~${Math.ceil(retryAfterSec)}s before retrying.`
        : ' Free-tier rate or daily quota reached. Please try again later.';
    return new ApiError(
      429,
      `AI service is temporarily unavailable.${retryHint}`,
      {
        code: 'AI_QUOTA_EXHAUSTED',
        details: {
          provider,
          retryAfterSeconds: Number.isFinite(retryAfterSec) && retryAfterSec > 0 ? Math.ceil(retryAfterSec) : null,
        },
      }
    );
  }

  if (status === 401 || status === 403) {
    return new ApiError(
      502,
      `AI service credentials for "${provider}" were rejected. Check your free API key configuration.`,
      { code: 'AI_AUTH_FAILED' }
    );
  }

  if (
    status === 404 ||
    (lowered.includes('model') &&
      (lowered.includes('not found') ||
        lowered.includes('decommissioned') ||
        lowered.includes('does not exist')))
  ) {
    return new ApiError(
      502,
      `Configured AI model for "${provider}" is unavailable. Update your model env variable to an active free-tier model.`,
      { code: 'AI_MODEL_UNAVAILABLE' }
    );
  }

  return new ApiError(
    502,
    'AI service is temporarily unavailable. Please try again later.',
    { code: 'AI_PROVIDER_ERROR' }
  );
}

async function performJsonFetch(url, options, { provider, timeoutMs, fetchImpl = fetch }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(url, {
      ...options,
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      console.warn(`[AI] ${provider} returned HTTP ${response.status}:`, errText.slice(0, 220));
      const retryAfter = response.headers?.get?.('retry-after') || null;
      throw buildProviderHttpError(provider, response.status, errText, retryAfter);
    }

    const data = await response.json().catch(() => null);
    if (!data) {
      throw new ApiError(502, 'Received an invalid response from the AI provider.', {
        code: 'AI_INVALID_RESPONSE',
      });
    }
    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err?.name === 'AbortError' || err?.name === 'TimeoutError') {
      throw new ApiError(504, 'AI service timed out. Please try again shortly.', {
        code: 'AI_TIMEOUT',
      });
    }
    throw new ApiError(
      502,
      'AI service is temporarily unavailable. Please try again later.',
      { code: 'AI_NETWORK_ERROR' }
    );
  } finally {
    clearTimeout(timer);
  }
}

async function callGroq(cfg, { systemPrompt, messages, jsonMode, temperature, maxTokens }, fetchImpl) {
  if (!cfg.groqApiKey) {
    throw new ApiError(
      503,
      'TripMate AI is not configured yet (missing GROQ_API_KEY on server).',
      { code: 'AI_NOT_CONFIGURED' }
    );
  }

  const chatMessages = [
    ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
    ...messages.map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.content || ''),
    })),
  ];

  const isReasoningModel = /gpt-oss|qwen/i.test(cfg.groqModel);
  const body = {
    model: cfg.groqModel,
    messages: chatMessages,
    temperature,
    max_completion_tokens: isReasoningModel ? Math.max(maxTokens, 750) : maxTokens,
    ...(isReasoningModel && /gpt-oss/i.test(cfg.groqModel)
      ? { reasoning_effort: 'low' }
      : {}),
    ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
  };

  const data = await performJsonFetch(
    'https://api.groq.com/openai/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.groqApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    },
    { provider: 'groq', timeoutMs: cfg.timeoutMs, fetchImpl }
  );

  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) {
    throw new ApiError(502, 'AI provider returned an empty response. Please retry.', {
      code: 'AI_EMPTY_RESPONSE',
    });
  }

  return {
    provider: 'groq',
    model: data.model || cfg.groqModel,
    content: text.trim(),
  };
}

async function callGemini(cfg, { systemPrompt, messages, jsonMode, temperature, maxTokens }, fetchImpl) {
  if (!cfg.geminiApiKey) {
    throw new ApiError(
      503,
      'TripMate AI Gemini provider is not configured (missing GEMINI_API_KEY on server).',
      { code: 'AI_NOT_CONFIGURED' }
    );
  }

  const encodedModel = encodeURIComponent(cfg.geminiModel);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:generateContent?key=${encodeURIComponent(cfg.geminiApiKey)}`;

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: String(m.content || '') }],
  }));

  const body = {
    ...(systemPrompt
      ? { systemInstruction: { parts: [{ text: String(systemPrompt) }] } }
      : {}),
    contents,
    generationConfig: {
      temperature,
      maxOutputTokens: maxTokens,
      ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
    },
  };

  const data = await performJsonFetch(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    { provider: 'gemini', timeoutMs: cfg.timeoutMs, fetchImpl }
  );

  const parts = data?.candidates?.[0]?.content?.parts;
  const text = Array.isArray(parts)
    ? parts.map((p) => p.text || '').join('').trim()
    : '';

  if (!text) {
    throw new ApiError(502, 'Gemini returned an empty response. Please retry.', {
      code: 'AI_EMPTY_RESPONSE',
    });
  }

  return {
    provider: 'gemini',
    model: cfg.geminiModel,
    content: text,
  };
}

async function callOllama(cfg, { systemPrompt, messages, jsonMode, temperature, maxTokens }, fetchImpl) {
  if (!cfg.ollamaBaseUrl || !cfg.ollamaModel) {
    throw new ApiError(
      503,
      'Local Ollama provider is not configured (set OLLAMA_BASE_URL and OLLAMA_MODEL).',
      { code: 'AI_NOT_CONFIGURED' }
    );
  }

  const chatMessages = [
    ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
    ...messages.map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.content || ''),
    })),
  ];

  const body = {
    model: cfg.ollamaModel,
    messages: chatMessages,
    stream: false,
    ...(jsonMode ? { format: 'json' } : {}),
    options: {
      temperature,
      num_predict: maxTokens,
    },
  };

  const data = await performJsonFetch(
    `${cfg.ollamaBaseUrl}/api/chat`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    { provider: 'ollama', timeoutMs: cfg.timeoutMs, fetchImpl }
  );

  const text = data?.message?.content;
  if (typeof text !== 'string' || !text.trim()) {
    throw new ApiError(502, 'Ollama returned an empty response. Please retry.', {
      code: 'AI_EMPTY_RESPONSE',
    });
  }

  return {
    provider: 'ollama',
    model: data.model || cfg.ollamaModel,
    content: text.trim(),
  };
}

/**
 * Invokes ONLY the selected free-tier AI provider (no silent paid upgrades).
 */
export async function generateAiCompletion({
  systemPrompt = '',
  messages = [],
  jsonMode = false,
  temperature = 0.2,
  maxTokens = 700,
  configOverride = {},
  fetchImpl = fetch,
}) {
  const cfg = resolveAiConfig(configOverride);
  if (!SUPPORTED_AI_PROVIDERS.includes(cfg.provider)) {
    throw new ApiError(
      500,
      `Unsupported AI provider "${cfg.provider}". Supported: groq, gemini, ollama.`,
      { code: 'AI_PROVIDER_INVALID' }
    );
  }

  const safeMaxTokens = Math.min(Math.max(Number(maxTokens) || 512, 64), MAX_COMPLETION_TOKENS);
  const safeTemperature = Math.min(Math.max(Number(temperature) || 0.2, 0), 1);

  const params = {
    systemPrompt,
    messages,
    jsonMode: Boolean(jsonMode),
    temperature: safeTemperature,
    maxTokens: safeMaxTokens,
  };

  if (cfg.provider === 'groq') {
    return callGroq(cfg, params, fetchImpl);
  }
  if (cfg.provider === 'gemini') {
    return callGemini(cfg, params, fetchImpl);
  }
  return callOllama(cfg, params, fetchImpl);
}
