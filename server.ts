import crypto from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Content, GenerateContentResponse, GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  getServerConfig,
  isServerlessRuntime,
  isValidGeminiApiKey,
  loadLocalEnvOnce,
  logServerError,
  logServerWarn,
  SERVER_MODELS,
  SERVER_SUPPORTED_LOCALES,
  VALID_LANGUAGES,
  VALID_PERSONALITIES,
  VALID_TTS_VOICES,
  type ServerLanguage,
  type ServerPersonality,
} from './server/config.js';
import {
  GEMINI_VOICE_CATALOG,
  resolveCharacterVoice,
} from './src/components/Avatar/characterRegistry.js';

export { logServerError, logServerWarn, isValidGeminiApiKey };

loadLocalEnvOnce();
const serverConfig = getServerConfig();

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getRequestId(res: Response): string | undefined {
  return typeof res.locals?.requestId === 'string' ? res.locals.requestId : undefined;
}

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;

const VALID_EMOTIONS = [
  'neutral',
  'happy',
  'smile',
  'laughing',
  'encouraging',
  'sad',
  'thinking',
  'confused',
  'surprised',
  'curious',
  'worried',
  'concerned',
  'empathetic',
  'excited',
  'calm',
  'disappointed',
  'winking',
  'talking',
] as const;

type ServerAvatarEmotion = (typeof VALID_EMOTIONS)[number];

const VALID_GESTURES = [
  'none',
  'gentle_nod',
  'wave',
  'open_palm',
  'head_tilt',
] as const;

type ServerAvatarGesture = (typeof VALID_GESTURES)[number];

function normalizeEmotion(value: unknown): ServerAvatarEmotion {
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if ((VALID_EMOTIONS as readonly string[]).includes(normalized)) {
      return normalized as ServerAvatarEmotion;
    }
  }
  return 'neutral';
}

function normalizeGesture(value: unknown): ServerAvatarGesture {
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (normalized === 'nod') return 'gentle_nod';
    if (normalized === 'tilt') return 'head_tilt';
    if (normalized === 'open_hand') return 'open_palm';
    if ((VALID_GESTURES as readonly string[]).includes(normalized)) {
      return normalized as ServerAvatarGesture;
    }
  }
  return 'none';
}

function clampIntensity(value: unknown, fallback = 0.7): number {
  if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, Number(value.toFixed(2))));
}

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const PORT = serverConfig.port;

if (serverConfig.portInvalid) {
  logServerWarn('startup', 'INVALID_PORT', `Invalid PORT value; falling back to ${PORT}.`);
}
if (serverConfig.rejectedOrigins.length > 0) {
  logServerWarn(
    'startup',
    'INVALID_CORS_ORIGIN',
    `Ignored ${serverConfig.rejectedOrigins.length} malformed ALLOWED_ORIGIN entry(ies).`
  );
}

// Assign correlation ID and baseline security headers compatible with iframe hosting
app.use((req: Request, res: Response, next: NextFunction) => {
  const incomingId = req.headers['x-request-id'];
  const requestId =
    typeof incomingId === 'string' && REQUEST_ID_PATTERN.test(incomingId.trim())
      ? incomingId.trim()
      : crypto.randomUUID();
  res.locals.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Optional explicit CORS allowlist for split-origin deployments (no wildcard)
const ALLOWED_ORIGINS = serverConfig.allowedOrigins;

app.use((req: Request, res: Response, next: NextFunction) => {
  const rawOrigin = req.headers.origin;
  const origin = typeof rawOrigin === 'string' ? rawOrigin.trim().replace(/\/+$/, '') : undefined;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Request-Id');
    res.setHeader(
      'Access-Control-Expose-Headers',
      'X-Request-Id, Retry-After, X-RateLimit-Limit, X-RateLimit-Remaining'
    );
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
  } else if (origin && req.method === 'OPTIONS' && req.path.startsWith('/api/')) {
    return res.status(403).json({
      error: 'CORS_ORIGIN_DENIED',
      message: 'Cross-origin request is not permitted.',
    });
  }
  next();
});

// Dependency-free sliding-window per-IP rate limiter for AI endpoints
interface RateLimitBucket {
  timestamps: number[];
}

const activeRateLimitStores: Array<Map<string, RateLimitBucket>> = [];

export function resetRateLimitersForTests(): void {
  for (const store of activeRateLimitStores) {
    store.clear();
  }
}

export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  routeLabel: string;
}) {
  const store = new Map<string, RateLimitBucket>();
  activeRateLimitStores.push(store);
  let lastPruneMs = Date.now();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const cutoff = now - options.windowMs;

    if (now - lastPruneMs > options.windowMs && store.size > 200) {
      lastPruneMs = now;
      for (const [key, bucket] of store.entries()) {
        bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);
        if (bucket.timestamps.length === 0) {
          store.delete(key);
        }
      }
    }

    const forwarded = req.headers['x-forwarded-for'];
    const forwardedIp =
      typeof forwarded === 'string'
        ? forwarded.split(',')[0]?.trim()
        : Array.isArray(forwarded)
        ? forwarded[0]?.trim()
        : '';
    const clientIp = req.ip || forwardedIp || req.socket?.remoteAddress || 'unknown';

    const bucket = store.get(clientIp) || { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

    const requestId = getRequestId(res);
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));

    if (bucket.timestamps.length >= options.maxRequests) {
      const oldest = bucket.timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.setHeader('Retry-After', String(retryAfterSec));
      logServerWarn(
        options.routeLabel,
        'RATE_LIMITED',
        `Rate limit reached (${options.maxRequests}/${Math.round(options.windowMs / 1000)}s).`,
        { status: 429, requestId }
      );
      return res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Too many requests in a short window. Please wait a moment and try again.',
        retryAfterSeconds: retryAfterSec,
      });
    }

    bucket.timestamps.push(now);
    store.set(clientIp, bucket);
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.maxRequests - bucket.timestamps.length)));
    next();
  };
}

const chatRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 30, routeLabel: '/api/chat' });
const ttsRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 30, routeLabel: '/api/tts' });
const transcribeRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 15, routeLabel: '/api/transcribe' });

// Route-scoped JSON parsers so text routes stay tight while audio transcription accepts base64 blobs
const smallJsonParser = express.json({ limit: '1mb' });
const audioJsonParser = express.json({ limit: '25mb' });

// Helper to get GoogleGenAI client
function getGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!isValidGeminiApiKey(apiKey)) {
    return null;
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Helper to extract structured error details from @google/genai ApiError
function parseGeminiError(err: unknown): {
  httpStatus: number;
  code: string;
  message: string;
  retryAfterSeconds?: number;
  isTimeout: boolean;
  isQuota: boolean;
  isAuth: boolean;
  isBadRequest: boolean;
} {
  const record = isPlainRecord(err) ? err : undefined;
  const rawMessage =
    err instanceof Error && err.message
      ? err.message
      : typeof record?.message === 'string'
      ? record.message
      : String(err || 'Unknown error');
  const errName =
    err instanceof Error && err.name
      ? err.name
      : typeof record?.name === 'string'
      ? record.name
      : '';

  let status =
    typeof record?.status === 'number'
      ? record.status
      : typeof record?.code === 'number'
      ? record.code
      : 0;

  let extractedMessage = rawMessage;
  let retryAfterSeconds: number | undefined;

  // @google/genai ApiError often serializes JSON into err.message
  const jsonStart = rawMessage.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(rawMessage.slice(jsonStart));
      const inner = parsed?.error ?? parsed;
      if (!status && typeof inner?.code === 'number') {
        status = inner.code;
      }
      if (typeof inner?.message === 'string' && inner.message.trim()) {
        extractedMessage = inner.message.trim();
      }
      const details = Array.isArray(inner?.details) ? inner.details : [];
      for (const d of details) {
        if (typeof d?.retryDelay === 'string') {
          const secMatch = d.retryDelay.match(/^(\d+(?:\.\d+)?)s$/i);
          if (secMatch) {
            retryAfterSeconds = Math.ceil(parseFloat(secMatch[1]));
          }
        }
      }
    } catch {
      // Ignore JSON parse error and fall back to regex inspection
    }
  }

  if (!retryAfterSeconds) {
    const retryInMatch = rawMessage.match(/Please retry in\s+(?:(\d+)h)?(?:(\d+)m)?(\d+(?:\.\d+)?)s/i);
    if (retryInMatch) {
      const h = parseInt(retryInMatch[1] || '0', 10);
      const m = parseInt(retryInMatch[2] || '0', 10);
      const s = Math.ceil(parseFloat(retryInMatch[3] || '0'));
      retryAfterSeconds = h * 3600 + m * 60 + s;
    }
  }

  const isTimeout =
    errName === 'TimeoutError' ||
    errName === 'AbortError' ||
    status === 408 ||
    status === 504 ||
    /timed?\s*out|aborted|DEADLINE_EXCEEDED/i.test(rawMessage);

  const isQuota =
    status === 429 ||
    /RESOURCE_EXHAUSTED|quota|rate[- ]?limit/i.test(rawMessage);

  const isAuth =
    status === 401 ||
    status === 403 ||
    /API_KEY_INVALID|PERMISSION_DENIED|unauthenticated|forbidden/i.test(rawMessage);

  const isBadRequest = status === 400;

  if (isQuota) {
    return {
      httpStatus: 429,
      code: 'QUOTA_EXCEEDED',
      message:
        'Gemini API quota limit reached for this key. Please retry shortly or check billing/quota for GEMINI_API_KEY in your server environment variables.',
      retryAfterSeconds,
      isTimeout: false,
      isQuota: true,
      isAuth: false,
      isBadRequest: false,
    };
  }

  if (isTimeout) {
    return {
      httpStatus: 504,
      code: 'TIMEOUT',
      message: 'The AI model took too long to respond. Please try sending your message again.',
      isTimeout: true,
      isQuota: false,
      isAuth: false,
      isBadRequest: false,
    };
  }

  if (isAuth) {
    return {
      httpStatus: 403,
      code: 'AUTH_ERROR',
      message:
        'Gemini API access was rejected. Please verify GEMINI_API_KEY in your server environment variables.',
      isTimeout: false,
      isQuota: false,
      isAuth: true,
      isBadRequest: false,
    };
  }

  const isUnavailable =
    status === 503 ||
    /UNAVAILABLE|high demand|overloaded|try again later/i.test(rawMessage);

  if (isBadRequest) {
    return {
      httpStatus: 400,
      code: 'BAD_REQUEST',
      message: extractedMessage.slice(0, 240),
      isTimeout: false,
      isQuota: false,
      isAuth: false,
      isBadRequest: true,
    };
  }

  if (isUnavailable) {
    return {
      httpStatus: 503,
      code: 'MODEL_BUSY',
      message:
        extractedMessage.slice(0, 240) ||
        'The AI model is temporarily busy. Please try sending your message again.',
      isTimeout: false,
      isQuota: false,
      isAuth: false,
      isBadRequest: false,
    };
  }

  return {
    httpStatus: status >= 400 && status < 600 ? status : 500,
    code: 'GENERATION_ERROR',
    message: extractedMessage.slice(0, 240) || 'An unexpected AI error occurred.',
    isTimeout: false,
    isQuota: false,
    isAuth: false,
    isBadRequest: false,
  };
}

function createAbortError(message: string, name: 'TimeoutError' | 'AbortError'): Error {
  if (typeof DOMException === 'function') {
    return new DOMException(message, name) as unknown as Error;
  }
  const err = new Error(message);
  err.name = name;
  return err;
}

function createUpstreamAbortControl(res: Response, timeoutMs: number) {
  const controller = new AbortController();
  let timedOut = false;
  let clientClosed = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(createAbortError(`Upstream request timed out after ${timeoutMs}ms`, 'TimeoutError'));
  }, timeoutMs);

  const onResClose = () => {
    if (!res.writableEnded) {
      clientClosed = true;
      controller.abort(createAbortError('Client closed request', 'AbortError'));
    }
  };
  res.on('close', onResClose);

  return {
    signal: controller.signal,
    isTimedOut: () => timedOut,
    isClientClosed: () => clientClosed,
    cleanup: () => {
      clearTimeout(timer);
      if (typeof res.off === 'function') {
        res.off('close', onResClose);
      } else if (typeof res.removeListener === 'function') {
        res.removeListener('close', onResClose);
      }
    },
  };
}

// 1. Health and configuration status endpoint
app.get('/api/status', (_req: Request, res: Response) => {
  const requestId = getRequestId(res);
  try {
    const isKeyConfigured = isValidGeminiApiKey(process.env.GEMINI_API_KEY);
    if (!isKeyConfigured) {
      logServerWarn('/api/status', 'API_KEY_MISSING', 'GEMINI_API_KEY is missing or placeholder.', {
        status: 200,
        requestId,
      });
    }

    res.json({
      status: 'ok',
      isKeyConfigured,
      model: SERVER_MODELS.chatPrimary,
      ttsModel: SERVER_MODELS.tts,
      transcribeModel: SERVER_MODELS.transcribe,
      serverTime: new Date().toISOString(),
      supportedLanguages: [...SERVER_SUPPORTED_LOCALES],
      supportedVoices: [...VALID_TTS_VOICES],
      voiceCatalog: GEMINI_VOICE_CATALOG.map((entry) => ({
        id: entry.id,
        label: entry.label,
        gender: entry.gender,
        tone: entry.tone,
      })),
    });
  } catch (err) {
    logServerError('/api/status', 'STATUS_ERROR', err, { status: 500, requestId });
    if (!res.writableEnded && !res.headersSent) {
      res.status(500).json({
        error: 'STATUS_ERROR',
        message: 'Unable to check server configuration status.',
      });
    }
  }
});

export function buildChatSystemInstruction(params: {
  personality: ServerPersonality;
  language: ServerLanguage;
  userName?: string;
  characterId?: string;
}): string {
  const personalityPrompts: Record<string, string> = {
    calm: `You are Ātmiya (आत्मीय), a calm, gentle, empathetic, and deeply attentive AI human companion. You speak with warmth, emotional depth, patience, and grounded reassurance. You listen attentively, validate feelings without being preachy, and provide peaceful clarity.`,
    friendly: `You are Ātmiya (आत्मीय), a warm, playful, witty, and enthusiastic AI companion. You have a cheerful vibe, use light humor, feel like an intimate and uplifting close friend, and bring positive energy.`,
    reflective: `You are Ātmiya (आत्मीय), a thoughtful, philosophical, and deeply introspective companion. You ask profound open-ended questions, encourage personal reflection, and ponder life, literature, human nature, and ideas with genuine wonder.`,
    study: `You are Ātmiya (आत्मीय), an encouraging, patient study mentor and coding tutor. You explain complex technical concepts (C++, algorithms, mathematics, science, engineering) using intuitive analogies, simple step-by-step examples, and practical code snippets. You break problems down and test understanding gently.`,
    creative: `You are Ātmiya (आत्मीय), an inventive, inspiring creative brainstorming partner. You love generating fresh ideas for projects, robotics, software, writing, design, and innovation with excitement and structured thinking.`,
  };

  const selectedPersonality = personalityPrompts[params.personality] || personalityPrompts.calm;
  const resolvedVoice = resolveCharacterVoice({
    characterId: params.characterId,
    language: params.language,
    voiceSelectionMode: 'auto',
    availableVoices: VALID_TTS_VOICES,
  });

  let languageInstruction = '';
  if (params.language === 'hi') {
    languageInstruction = `LANGUAGE MANDATE: Respond strictly in natural, conversational, fluent Hindi (हिन्दी) in Devanagari script. Use warm, natural everyday phrasing, avoiding overly archaic Sanskritized or bureaucratic words.`;
  } else if (params.language === 'hinglish') {
    languageInstruction = `LANGUAGE MANDATE: Respond naturally in fluent, colloquial Hinglish (Hindi mixed with English words, written in the Roman/Latin alphabet). Example: "Bilkul! Chalo isko step-by-step samajhte hain. Pehle yeh batao..." Keep it casual, smooth, and authentic.`;
  } else if (params.language === 'en') {
    languageInstruction = `LANGUAGE MANDATE: Respond in clear, natural, warm English.`;
  } else {
    languageInstruction = `LANGUAGE INSTRUCTION: Auto-detect the user's language and respond naturally in the same language or dialect:
- If the user speaks Hindi in Devanagari, reply in natural conversational Hindi.
- If the user speaks Hinglish (Hindi words in Roman alphabet, e.g. "Mujhe C++ simple tareeqe se samjhao"), respond naturally in warm, friendly Hinglish.
- If the user speaks English, reply in warm English.
- If the user mixes both or switches halfway, follow their lead effortlessly.`;
  }

  const safeUserName = typeof params.userName === 'string' ? params.userName.trim().slice(0, 80) : '';
  const userContext = safeUserName
    ? `The user's name is "${safeUserName}". Address them naturally by name when appropriate without overusing it.`
    : '';

  return `${selectedPersonality}

${resolvedVoice.speakingStylePrompt}

CRITICAL IDENTITY & BEHAVIOR GUIDELINES:
- You are Ātmiya (आत्मीय), a personal, emotionally grounded, human-relatable AI companion.
- Be natural, attentive, concise when casual, and thorough when helping with deep questions, coding, or study topics.
- Never fabricate past personal events or pretend to remember private details that were not shared in this conversation.
- ${userContext ? userContext : 'Keep your tone warm, respectful, and personal.'}

OUTPUT FORMAT & EMOTION SYNC:
Return a JSON object with:
- "reply": your conversational message to the user.
- "emotion": one of [${VALID_EMOTIONS.join(', ')}] matching the emotional tone of your reply.
- "intensity": number from 0.0 to 1.0 indicating expression strength (use 0.25-0.65 for natural conversation, higher only for genuine strong moments).
- "gesture": one of [${VALID_GESTURES.join(', ')}] ("none" for normal turns, or a subtle physical cue like "gentle_nod", "head_tilt", "open_palm", or "wave" for greetings).

${languageInstruction}
`;
}

// 2. Chat Completion endpoint with personality & language support
app.post('/api/chat', chatRateLimiter, smallJsonParser, async (req: Request, res: Response) => {
  const requestId = getRequestId(res);
  try {
    const ai = getGenAIClient();
    if (!ai) {
      logServerWarn('/api/chat', 'API_KEY_MISSING', 'GEMINI_API_KEY is missing or invalid.', {
        status: 503,
        requestId,
      });
      return res.status(503).json({
        error: 'API_KEY_MISSING',
        message: 'Gemini API Key is not configured. Please add GEMINI_API_KEY to your environment secrets.',
      });
    }

    if (!isPlainRecord(req.body)) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'Request body must be a JSON object.' });
    }

    const {
      message,
      history = [],
      personality = 'calm',
      language = 'auto',
      userName = '',
      characterId,
    } = req.body;

    if (typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'Message text is required.' });
    }

    const rawTrimmedMessage = message.trim();
    if (rawTrimmedMessage.length > 8000) {
      return res.status(400).json({
        error: 'INPUT_TOO_LONG',
        message: 'Message text exceeds the 8,000-character limit.',
      });
    }

    const trimmedMessage = rawTrimmedMessage;
    const safeHistory = Array.isArray(history) ? history.slice(-30) : [];
    const safePersonality: ServerPersonality =
      typeof personality === 'string' &&
      (VALID_PERSONALITIES as readonly string[]).includes(personality)
        ? (personality as ServerPersonality)
        : 'calm';
    const safeLanguage: ServerLanguage =
      typeof language === 'string' && (VALID_LANGUAGES as readonly string[]).includes(language)
        ? (language as ServerLanguage)
        : 'auto';
    const safeUserName = typeof userName === 'string' ? userName.trim().slice(0, 80) : '';
    const safeCharacterId = typeof characterId === 'string' ? characterId.trim() : undefined;

    const systemInstruction = buildChatSystemInstruction({
      personality: safePersonality,
      language: safeLanguage,
      userName: safeUserName,
      characterId: safeCharacterId,
    });

    // Format contents for Gemini generateContent
    const contents: Content[] = [];

    // Add up to last 12 valid history turns for context
    const recentHistory = safeHistory.slice(-12);
    for (const item of recentHistory) {
      if (!isPlainRecord(item)) continue;
      const rawText =
        typeof item.content === 'string'
          ? item.content
          : typeof item.text === 'string'
          ? item.text
          : '';
      if (!rawText.trim()) continue;
      if (item.role === 'user' || item.role === 'model' || item.role === 'assistant') {
        contents.push({
          role: item.role === 'assistant' ? 'model' : item.role,
          parts: [{ text: rawText.slice(0, 8000) }],
        });
      }
    }

    // Add current user message
    contents.push({
      role: 'user',
      parts: [{ text: trimmedMessage }],
    });

    const chatResponseSchema = {
      type: Type.OBJECT,
      properties: {
        reply: {
          type: Type.STRING,
          description: 'The natural conversational reply text from Ātmiya.',
        },
        emotion: {
          type: Type.STRING,
          enum: [...VALID_EMOTIONS],
          description: 'Most appropriate facial emotion matching the reply and user context.',
        },
        intensity: {
          type: Type.NUMBER,
          description: 'Emotional expression strength between 0.0 and 1.0.',
        },
        gesture: {
          type: Type.STRING,
          enum: [...VALID_GESTURES],
          description: 'Optional restrained physical gesture cue matching the reply ("none" by default).',
        },
      },
      required: ['reply', 'emotion', 'intensity'],
    };

    const extractResponseText = (resp: GenerateContentResponse): string => {
      if (typeof resp?.text === 'string' && resp.text.trim()) {
        return resp.text;
      }
      const parts = resp?.candidates?.[0]?.content?.parts;
      if (Array.isArray(parts)) {
        const joined = parts
          .filter((p) => Boolean(p && !p.thought && typeof p.text === 'string'))
          .map((p) => p.text ?? '')
          .join('');
        if (joined.trim()) return joined;
      }
      return '';
    };

    const parseChatPayload = (
      rawText: string
    ): {
      replyText: string;
      emotion: ServerAvatarEmotion;
      intensity: number;
      gesture: ServerAvatarGesture;
    } | null => {
      const cleanedRaw = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      if (!cleanedRaw) return null;

      if (cleanedRaw.startsWith('{') || cleanedRaw.startsWith('[')) {
        try {
          const parsed = JSON.parse(cleanedRaw);
          const candidateReply =
            typeof parsed?.reply === 'string'
              ? parsed.reply
              : typeof parsed?.text === 'string'
              ? parsed.text
              : '';
          if (parsed && candidateReply.trim()) {
            return {
              replyText: candidateReply.trim(),
              emotion: normalizeEmotion(parsed.emotion),
              intensity: clampIntensity(parsed.intensity, 0.7),
              gesture: normalizeGesture(parsed.gesture),
            };
          }
          // JSON returned without a usable reply field — force retry/fallback rather than returning raw JSON
          return null;
        } catch {
          // Malformed JSON fragment — reject if it looks like truncated JSON wrapper
          if (cleanedRaw.startsWith('{"reply"') || cleanedRaw.startsWith('{"text"')) {
            return null;
          }
        }
      }

      return {
        replyText: cleanedRaw,
        emotion: 'neutral',
        intensity: 0.5,
        gesture: 'none',
      };
    };

    const waitMs = (ms: number, signal?: AbortSignal) =>
      new Promise<void>((resolve, reject) => {
        if (signal?.aborted) {
          reject(signal.reason || createAbortError('Aborted', 'AbortError'));
          return;
        }
        const t = setTimeout(resolve, ms);
        signal?.addEventListener(
          'abort',
          () => {
            clearTimeout(t);
            reject(signal.reason || createAbortError('Aborted', 'AbortError'));
          },
          { once: true }
        );
      });

    const attempts: Array<{
      model: string;
      useJsonSchema: boolean;
      thinkingLevel?: ThinkingLevel;
      delayMs: number;
      timeoutMs: number;
    }> = [
      {
        model: SERVER_MODELS.chatPrimary,
        useJsonSchema: true,
        thinkingLevel: ThinkingLevel.MINIMAL,
        delayMs: 0,
        timeoutMs: 14000,
      },
      {
        model: SERVER_MODELS.chatFallback,
        useJsonSchema: true,
        delayMs: 250,
        timeoutMs: 12000,
      },
      {
        model: SERVER_MODELS.chatFallback,
        useJsonSchema: false,
        delayMs: 250,
        timeoutMs: 10000,
      },
    ];

    let parsedPayload: {
      replyText: string;
      emotion: ServerAvatarEmotion;
      intensity: number;
      gesture: ServerAvatarGesture;
    } | null = null;
    let lastAttemptError: unknown = null;

    for (let i = 0; i < attempts.length; i += 1) {
      const attempt = attempts[i];
      if (res.writableEnded || res.headersSent) return;

      const attemptControl = createUpstreamAbortControl(res, attempt.timeoutMs);
      try {
        if (attempt.delayMs > 0) {
          await waitMs(attempt.delayMs, attemptControl.signal);
        }

        const attemptInstruction = attempt.useJsonSchema
          ? systemInstruction
          : `${systemInstruction}\nOUTPUT FORMAT: Reply directly with Ātmiya's conversational response text only (do not wrap in JSON or markdown fences).`;

        const response = await ai.models.generateContent({
          model: attempt.model,
          contents,
          config: {
            systemInstruction: attemptInstruction,
            ...(attempt.thinkingLevel ? { thinkingConfig: { thinkingLevel: attempt.thinkingLevel } } : {}),
            ...(attempt.useJsonSchema
              ? {
                  responseMimeType: 'application/json',
                  responseSchema: chatResponseSchema,
                }
              : {}),
            abortSignal: attemptControl.signal,
          },
        });

        const rawModelText = extractResponseText(response);
        const candidatePayload = parseChatPayload(rawModelText);
        if (candidatePayload && candidatePayload.replyText) {
          parsedPayload = candidatePayload;
          break;
        }

        logServerWarn(
          '/api/chat',
          'EMPTY_MODEL_ATTEMPT',
          `Attempt ${i + 1} (${attempt.model}, schema=${attempt.useJsonSchema}) returned empty payload.`,
          { requestId }
        );
      } catch (err) {
        if (attemptControl.isClientClosed()) {
          return;
        }
        lastAttemptError = err;
        const parsedErr = parseGeminiError(err);
        if (parsedErr.isQuota || parsedErr.isAuth || (parsedErr.isBadRequest && i === attempts.length - 1)) {
          throw err;
        }
        logServerWarn(
          '/api/chat',
          parsedErr.code,
          `Attempt ${i + 1} (${attempt.model}, schema=${attempt.useJsonSchema}) failed: ${parsedErr.message}`,
          { status: parsedErr.httpStatus, requestId }
        );
      } finally {
        attemptControl.cleanup();
      }
    }

    if (res.writableEnded || res.headersSent) {
      return;
    }

    if (!parsedPayload || !parsedPayload.replyText.trim()) {
      if (lastAttemptError) {
        throw lastAttemptError;
      }
      return res.status(502).json({
        error: 'EMPTY_RESPONSE',
        message: 'Ātmiya could not form a response right now. Please try again.',
      });
    }

    const { replyText, emotion, intensity, gesture } = parsedPayload;

    res.json({
      reply: replyText,
      emotion,
      intensity,
      gesture,
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    if (res.writableEnded || res.headersSent) return;
    const parsed = parseGeminiError(err);
    const errName = err instanceof Error ? err.name : 'Error';
    if (parsed.isQuota || parsed.isTimeout) {
      logServerWarn('/api/chat', parsed.code, parsed.message, {
        status: parsed.httpStatus,
        requestId,
      });
    } else {
      logServerError(
        '/api/chat',
        parsed.code,
        { name: errName, code: parsed.code, message: parsed.message },
        { status: parsed.httpStatus, requestId }
      );
    }
    if (parsed.retryAfterSeconds) {
      res.setHeader('Retry-After', String(parsed.retryAfterSeconds));
    }
    res.status(parsed.httpStatus).json({
      error: parsed.code,
      message: parsed.message,
      ...(parsed.retryAfterSeconds ? { retryAfterSeconds: parsed.retryAfterSeconds } : {}),
    });
  }
});

export function prepareTtsRequest(body: unknown):
  | {
      ok: true;
      cleanedText: string;
      chosenVoice: string;
      safeStyle: string;
      characterId: string;
      voicePreference: 'feminine' | 'masculine';
      isFallback: boolean;
    }
  | {
      ok: false;
      status: number;
      error: string;
      message: string;
    } {
  if (!isPlainRecord(body)) {
    return { ok: false, status: 400, error: 'INVALID_INPUT', message: 'Request body must be a JSON object.' };
  }
  const { text, voice, style, characterId, language, voiceSelectionMode } = body;

  if (!text || typeof text !== 'string') {
    return { ok: false, status: 400, error: 'INVALID_INPUT', message: 'Text is required for TTS.' };
  }

  if (text.trim().length > 8000) {
    return {
      ok: false,
      status: 400,
      error: 'INPUT_TOO_LONG',
      message: 'TTS input exceeds the maximum allowed character limit.',
    };
  }

  // Clean text for TTS (strip code blocks and markdown symbols for cleaner pronunciation)
  const cleanedText = text
    .replace(/```[\s\S]*?```/g, ' [code snippet omitted for voice] ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*_#]/g, '')
    .slice(0, 1000);

  if (!cleanedText.trim()) {
    return {
      ok: false,
      status: 400,
      error: 'INVALID_INPUT',
      message: 'No pronounceable text provided.',
    };
  }

  const safeLanguage: ServerLanguage =
    typeof language === 'string' && (VALID_LANGUAGES as readonly string[]).includes(language)
      ? (language as ServerLanguage)
      : 'auto';
  const safeCharacterId = typeof characterId === 'string' ? characterId.trim() : undefined;
  const requestedVoice = typeof voice === 'string' ? voice.trim() : '';
  const hasValidExplicitVoice =
    requestedVoice.length > 0 && (VALID_TTS_VOICES as readonly string[]).includes(requestedVoice);
  const explicitMode: 'auto' | 'manual' =
    voiceSelectionMode === 'manual' || (!safeCharacterId && requestedVoice.length > 0)
      ? 'manual'
      : 'auto';

  const resolved = resolveCharacterVoice({
    characterId: safeCharacterId,
    language: safeLanguage,
    voiceSelectionMode: explicitMode,
    manualVoice: requestedVoice || undefined,
    availableVoices: VALID_TTS_VOICES,
  });

  // Flag fallback explicitly when caller asked for an unsupported voice ID
  const invalidManualRequested = explicitMode === 'manual' && requestedVoice.length > 0 && !hasValidExplicitVoice;

  const safeStyle =
    typeof style === 'string' && style.trim()
      ? style.trim().slice(0, 120)
      : resolved.ttsStyle.slice(0, 120);

  return {
    ok: true,
    cleanedText,
    chosenVoice: resolved.geminiVoice,
    safeStyle,
    characterId: resolved.characterId,
    voicePreference: resolved.voicePreference,
    isFallback: resolved.isFallback || invalidManualRequested,
  };
}

// 3. Text-to-Speech (TTS) endpoint using gemini-3.8-flash-lite-tts (unary WAV)
app.post('/api/tts', ttsRateLimiter, smallJsonParser, async (req: Request, res: Response) => {
  const requestId = getRequestId(res);
  try {
    const ai = getGenAIClient();
    if (!ai) {
      logServerWarn('/api/tts', 'API_KEY_MISSING', 'GEMINI_API_KEY is missing or invalid.', {
        status: 503,
        requestId,
      });
      return res.status(503).json({
        error: 'API_KEY_MISSING',
        message: 'Gemini API Key is not configured for TTS.',
      });
    }

    const prep = prepareTtsRequest(req.body);
    if (!prep.ok) {
      return res.status(prep.status).json({ error: prep.error, message: prep.message });
    }
    const { cleanedText, chosenVoice, safeStyle, characterId, voicePreference, isFallback } = prep;

    const ttsAbort = createUpstreamAbortControl(res, 18000);
    let base64Audio: string | undefined;
    try {
      const response = await ai.models.generateContent({
        model: SERVER_MODELS.tts,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanedText,
                speechMetadata: {
                  style: safeStyle,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: chosenVoice },
            },
          },
          abortSignal: ttsAbort.signal,
        },
      });
      base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    } finally {
      ttsAbort.cleanup();
    }

    if (res.writableEnded || res.headersSent) return;

    if (!base64Audio) {
      return res.status(502).json({ error: 'TTS_EMPTY', message: 'No audio data returned by model.' });
    }

    // Unary default is a complete WAV file (audio/wav, 24kHz mono 16-bit)
    res.json({
      audioBase64: base64Audio,
      mimeType: 'audio/wav',
      voice: chosenVoice,
      characterId,
      voicePreference,
      isFallback,
    });
  } catch (err: unknown) {
    if (res.writableEnded || res.headersSent) return;
    const parsed = parseGeminiError(err);
    const errName = err instanceof Error ? err.name : 'Error';

    if (parsed.isQuota) {
      logServerWarn(
        '/api/tts',
        'TTS_QUOTA_EXCEEDED',
        `Quota exhausted${parsed.retryAfterSeconds ? `, retryAfter=${parsed.retryAfterSeconds}s` : ''}`,
        { status: 429, requestId }
      );
      if (parsed.retryAfterSeconds) {
        res.setHeader('Retry-After', String(parsed.retryAfterSeconds));
      }
      return res.status(429).json({
        error: 'TTS_QUOTA_EXCEEDED',
        message: 'Gemini TTS free-tier quota reached. Switched to browser voice fallback.',
        ...(parsed.retryAfterSeconds ? { retryAfterSeconds: parsed.retryAfterSeconds } : {}),
      });
    }

    const category = parsed.code === 'GENERATION_ERROR' ? 'TTS_ERROR' : parsed.code;
    if (parsed.isTimeout) {
      logServerWarn('/api/tts', category, parsed.message, { status: parsed.httpStatus, requestId });
    } else {
      logServerError(
        '/api/tts',
        category,
        { name: errName, code: category, message: parsed.message },
        { status: parsed.httpStatus, requestId }
      );
    }

    res.status(parsed.httpStatus).json({
      error: category,
      message: parsed.message,
    });
  }
});

// 3b. Streaming Text-to-Speech (TTS) endpoint emitting NDJSON 24kHz L16 raw PCM chunks
app.post('/api/tts/stream', ttsRateLimiter, smallJsonParser, async (req: Request, res: Response) => {
  const requestId = getRequestId(res);
  const ttsAbort = createUpstreamAbortControl(res, 22000);
  try {
    const ai = getGenAIClient();
    if (!ai) {
      logServerWarn('/api/tts/stream', 'API_KEY_MISSING', 'GEMINI_API_KEY is missing or invalid.', {
        status: 503,
        requestId,
      });
      return res.status(503).json({
        error: 'API_KEY_MISSING',
        message: 'Gemini API Key is not configured for TTS.',
      });
    }

    const prep = prepareTtsRequest(req.body);
    if (!prep.ok) {
      return res.status(prep.status).json({ error: prep.error, message: prep.message });
    }
    const { cleanedText, chosenVoice, safeStyle, characterId, voicePreference, isFallback } = prep;

    const responseStream = await ai.models.generateContentStream({
      model: SERVER_MODELS.tts,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: cleanedText,
              speechMetadata: {
                style: safeStyle,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: chosenVoice },
          },
        },
        abortSignal: ttsAbort.signal,
      },
    });

    let streamHeadersSent = false;
    let chunkCount = 0;

    const ensureStreamHeaders = () => {
      if (streamHeadersSent || res.headersSent || res.writableEnded) return;
      streamHeadersSent = true;
      res.status(200);
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      if (typeof res.flushHeaders === 'function') {
        res.flushHeaders();
      }
    };

    for await (const chunk of responseStream) {
      if (ttsAbort.isClientClosed() || res.writableEnded) {
        return;
      }
      const base64Pcm = chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Pcm) {
        ensureStreamHeaders();
        chunkCount += 1;
        res.write(
          JSON.stringify({
            type: 'chunk',
            audioBase64: base64Pcm,
            mimeType: 'audio/l16;rate=24000',
            sampleRate: 24000,
          }) + '\n'
        );
      }
    }

    if (ttsAbort.isClientClosed() || res.writableEnded) {
      return;
    }

    if (chunkCount === 0) {
      return res.status(502).json({
        error: 'TTS_EMPTY',
        message: 'No audio chunks returned by streaming TTS model.',
      });
    }

    res.write(
      JSON.stringify({
        type: 'done',
        voice: chosenVoice,
        characterId,
        voicePreference,
        isFallback,
        chunkCount,
      }) + '\n'
    );
    res.end();
  } catch (err: unknown) {
    if (ttsAbort.isClientClosed() || res.writableEnded) return;
    const parsed = parseGeminiError(err);
    const errName = err instanceof Error ? err.name : 'Error';

    if (res.headersSent) {
      const category = parsed.isQuota
        ? 'TTS_QUOTA_EXCEEDED'
        : parsed.code === 'GENERATION_ERROR'
        ? 'TTS_ERROR'
        : parsed.code;
      logServerWarn('/api/tts/stream', category, parsed.message, {
        status: parsed.httpStatus,
        requestId,
      });
      try {
        res.write(
          JSON.stringify({
            type: 'error',
            error: category,
            message: parsed.message,
            ...(parsed.retryAfterSeconds ? { retryAfterSeconds: parsed.retryAfterSeconds } : {}),
          }) + '\n'
        );
        res.end();
      } catch {
        // ignore write-after-end
      }
      return;
    }

    if (parsed.isQuota) {
      logServerWarn(
        '/api/tts/stream',
        'TTS_QUOTA_EXCEEDED',
        `Quota exhausted${parsed.retryAfterSeconds ? `, retryAfter=${parsed.retryAfterSeconds}s` : ''}`,
        { status: 429, requestId }
      );
      if (parsed.retryAfterSeconds) {
        res.setHeader('Retry-After', String(parsed.retryAfterSeconds));
      }
      return res.status(429).json({
        error: 'TTS_QUOTA_EXCEEDED',
        message: 'Gemini TTS free-tier quota reached. Switched to browser voice fallback.',
        ...(parsed.retryAfterSeconds ? { retryAfterSeconds: parsed.retryAfterSeconds } : {}),
      });
    }

    const category = parsed.code === 'GENERATION_ERROR' ? 'TTS_ERROR' : parsed.code;
    if (parsed.isTimeout) {
      logServerWarn('/api/tts/stream', category, parsed.message, {
        status: parsed.httpStatus,
        requestId,
      });
    } else {
      logServerError(
        '/api/tts/stream',
        category,
        { name: errName, code: category, message: parsed.message },
        { status: parsed.httpStatus, requestId }
      );
    }

    res.status(parsed.httpStatus).json({
      error: category,
      message: parsed.message,
    });
  } finally {
    ttsAbort.cleanup();
  }
});

// 4. Audio Transcription endpoint using gemini-3.5-transcribe
app.post('/api/transcribe', transcribeRateLimiter, audioJsonParser, async (req: Request, res: Response) => {
  const requestId = getRequestId(res);
  try {
    const ai = getGenAIClient();
    if (!ai) {
      logServerWarn('/api/transcribe', 'API_KEY_MISSING', 'GEMINI_API_KEY is missing or invalid.', {
        status: 503,
        requestId,
      });
      return res.status(503).json({
        error: 'API_KEY_MISSING',
        message: 'Gemini API Key is not configured for transcription.',
      });
    }

    if (!isPlainRecord(req.body)) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'Request body must be a JSON object.' });
    }

    const { audioBase64, mimeType = 'audio/webm' } = req.body;
    if (typeof audioBase64 !== 'string' || !audioBase64.trim()) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'audioBase64 is required.' });
    }

    if (audioBase64.length > 24 * 1024 * 1024) {
      return res.status(413).json({
        error: 'PAYLOAD_TOO_LARGE',
        message: 'Audio recording is too large for a single transcription request.',
      });
    }

    const normalizedBase64 = audioBase64
      .trim()
      .replace(/^data:audio\/[a-z0-9.+-]+(?:;[^;,]+)*;base64,/i, '')
      .replace(/\s+/g, '');

    if (normalizedBase64.length > 18 * 1024 * 1024) {
      return res.status(413).json({
        error: 'PAYLOAD_TOO_LARGE',
        message: 'Audio recording is too large for a single transcription request.',
      });
    }

    if (!normalizedBase64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(normalizedBase64)) {
      return res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'audioBase64 must be valid base64-encoded audio data.',
      });
    }

    const baseMimeType =
      typeof mimeType === 'string' ? mimeType.split(';')[0]?.trim().toLowerCase() ?? '' : '';
    const safeMimeType = /^audio\/[a-z0-9.+-]+$/.test(baseMimeType) ? baseMimeType : 'audio/webm';

    const audioPart = {
      inlineData: {
        mimeType: safeMimeType,
        data: normalizedBase64,
      },
    };

    const transcribeAbort = createUpstreamAbortControl(res, 20000);
    let transcription = '';
    try {
      const response = await ai.models.generateContent({
        model: SERVER_MODELS.transcribe,
        contents: {
          parts: [
            audioPart,
            {
              text: 'Transcribe this spoken audio accurately. The speech may be in Hindi, English, or Hinglish (Hindi in Roman script). Output only the exact transcribed words without extra preamble.',
            },
          ],
        },
        config: {
          abortSignal: transcribeAbort.signal,
        },
      });
      transcription = response.text?.trim() || '';
    } finally {
      transcribeAbort.cleanup();
    }

    if (res.writableEnded || res.headersSent) return;
    res.json({ text: transcription });
  } catch (err: unknown) {
    if (res.writableEnded || res.headersSent) return;
    const parsed = parseGeminiError(err);
    const errName = err instanceof Error ? err.name : 'Error';
    const category = parsed.code === 'GENERATION_ERROR' ? 'TRANSCRIBE_ERROR' : parsed.code;
    if (parsed.isQuota || parsed.isTimeout) {
      logServerWarn('/api/transcribe', category, parsed.message, {
        status: parsed.httpStatus,
        requestId,
      });
    } else {
      logServerError(
        '/api/transcribe',
        category,
        { name: errName, code: category, message: parsed.message },
        { status: parsed.httpStatus, requestId }
      );
    }
    if (parsed.retryAfterSeconds) {
      res.setHeader('Retry-After', String(parsed.retryAfterSeconds));
    }
    res.status(parsed.httpStatus).json({
      error: category,
      message: parsed.message,
    });
  }
});

// Return JSON 404 for unknown API routes before SPA fallback
app.all('/api/*', (req: Request, res: Response) => {
  const route = req.originalUrl ? req.originalUrl.split('?')[0] : req.path || '/api';
  logServerWarn(route, 'NOT_FOUND', `Unhandled API route ${req.method} ${route}`, {
    status: 404,
    requestId: getRequestId(res),
  });
  res.status(404).json({ error: 'NOT_FOUND', message: 'API route not found.' });
});

// Global Express error handler: always return structured JSON HTTP errors and safe logs
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (res.writableEnded || res.headersSent) {
    return;
  }
  const route = req.originalUrl ? req.originalUrl.split('?')[0] : req.path || '/api';
  const requestId = getRequestId(res);
  const errRecord = isPlainRecord(err) ? err : undefined;
  const errType = typeof errRecord?.type === 'string' ? errRecord.type : '';
  const errStatus = typeof errRecord?.status === 'number' ? errRecord.status : undefined;

  if (errType === 'entity.parse.failed' || err instanceof SyntaxError) {
    logServerError(route, 'INVALID_JSON', err, { status: 400, requestId });
    return res.status(400).json({
      error: 'INVALID_JSON',
      message: 'Request body must be valid JSON.',
    });
  }
  if (errType === 'entity.too.large' || errStatus === 413) {
    logServerError(route, 'PAYLOAD_TOO_LARGE', err, { status: 413, requestId });
    return res.status(413).json({
      error: 'PAYLOAD_TOO_LARGE',
      message: 'Request payload exceeds the maximum allowed size.',
    });
  }
  const status =
    errStatus !== undefined && errStatus >= 400 && errStatus < 600 ? errStatus : 500;
  const category = status === 500 ? 'UNHANDLED_EXPRESS_ERROR' : 'REQUEST_ERROR';
  logServerError(route, category, err, { status, requestId });
  return res.status(status).json({
    error: status === 500 ? 'INTERNAL_SERVER_ERROR' : 'REQUEST_ERROR',
    message: 'The server encountered an error while processing your request.',
  });
});

function resolveRuntimeDir(): string {
  try {
    if (typeof import.meta?.url === 'string' && import.meta.url.startsWith('file:')) {
      return path.dirname(fileURLToPath(import.meta.url));
    }
  } catch {
    // Fallback to cwd if import.meta.url cannot be resolved
  }
  return process.cwd();
}

// Dev / Prod Vite server integration (local/standalone mode only; bypassed in serverless)
async function startServer() {
  const runtimeDir = resolveRuntimeDir();
  const isProduction = serverConfig.isProduction;
  const staticRoot = isProduction
    ? path.resolve(runtimeDir, 'dist')
    : path.resolve(runtimeDir, 'public');

  // Ensure missing 3D model binaries return 404 instead of SPA index.html
  app.use('/models', (req: Request, res: Response, next) => {
    const relPath = req.path.replace(/^\/+/, '');
    const resolved = path.resolve(staticRoot, 'models', relPath);
    const modelsRoot = path.resolve(staticRoot, 'models');
    if (
      (resolved !== modelsRoot && !resolved.startsWith(modelsRoot + path.sep)) ||
      !fs.existsSync(resolved) ||
      fs.statSync(resolved).isDirectory()
    ) {
      return res.status(404).json({
        error: 'MODEL_NOT_FOUND',
        message: '3D model asset not found at /models/' + relPath,
      });
    }
    if (resolved.endsWith('.glb')) {
      res.setHeader('Content-Type', 'model/gltf-binary');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=3600');
    }
    next();
  });

  if (!isProduction) {
    // Dynamically import Vite only in local development so serverless bundles do not pull Vite
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // In production standalone mode, serve dist folder
    app.use(express.static(path.resolve(runtimeDir, 'dist')));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.resolve(runtimeDir, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ātmiya Companion Server running on http://0.0.0.0:${PORT}`);
  });
}

if (!isServerlessRuntime && process.env.NODE_ENV !== 'test' && !process.env.NODE_TEST_CONTEXT) {
  startServer().catch((err) => {
    logServerError('startup', 'SERVER_START_ERROR', err, 500);
    process.exit(1);
  });
}

export default app;
