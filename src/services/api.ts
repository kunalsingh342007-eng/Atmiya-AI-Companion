import {
  AvatarEmotion,
  AvatarGestureHint,
  CompanionLanguage,
  CompanionPersonality,
  ChatMessage,
  SUPPORTED_TTS_VOICES,
  SystemStatus,
} from '../types/companion';
import { normalizeStructuredEmotionPayload } from '../components/Avatar/expressionRig';
import { getErrorMessage, isPlainObject } from '../utils/errors';

function resolveApiBaseUrl(): string {
  const raw = (import.meta.env?.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return raw;
    }
  } catch {
    if (raw.startsWith('/') && !raw.startsWith('//')) {
      return raw;
    }
  }
  console.warn('Ignoring invalid VITE_API_BASE_URL; falling back to same-origin API requests.');
  return '';
}

const API_BASE_URL = resolveApiBaseUrl();

function apiUrl(path: string): string {
  return API_BASE_URL ? `${API_BASE_URL}${path}` : path;
}

export interface ChatResponse {
  reply: string;
  emotion?: AvatarEmotion;
  intensity?: number;
  gesture?: AvatarGestureHint;
  timestamp: string;
}

export interface TTSResponse {
  audioBase64: string;
  mimeType: string;
  voice: string;
  characterId?: string;
  voicePreference?: 'feminine' | 'masculine';
  isFallback?: boolean;
}

export interface TtsStreamChunk {
  audioBase64: string;
  sampleRate: number;
}

export interface ApiErrorOptions {
  status?: number;
  code?: string;
  retryAfterSeconds?: number;
  requestId?: string;
  name?: string;
}

export class ApiError extends Error {
  public readonly status?: number;
  public readonly code?: string;
  public readonly retryAfterSeconds?: number;
  public readonly requestId?: string;

  constructor(message: string, opts: ApiErrorOptions = {}) {
    super(message);
    this.name = opts.name || 'ApiError';
    this.status = opts.status;
    this.code = opts.code;
    this.retryAfterSeconds = opts.retryAfterSeconds;
    this.requestId = opts.requestId;
  }
}

export function isApiError(err: unknown): err is ApiError {
  return err instanceof ApiError;
}

type NdjsonStreamEvent =
  | { type: 'chunk'; audioBase64: string; mimeType?: string; sampleRate?: number }
  | { type: 'error'; error?: string; message?: string; retryAfterSeconds?: number }
  | { type: 'done'; voice?: string; chunkCount?: number };

const DEFAULT_SYSTEM_STATUS: SystemStatus = {
  isKeyConfigured: false,
  model: 'gemini-helium',
  ttsModel: 'gemini-3.8-flash-lite-tts',
  transcribeModel: 'gemini-3.5-transcribe',
  supportedVoices: [...SUPPORTED_TTS_VOICES],
};

function readOptionalNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return undefined;
}

function readOptionalString(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value;
  return undefined;
}

function readRequestId(res: Response): string | undefined {
  const header = res.headers.get('x-request-id');
  return header && header.trim() ? header.trim() : undefined;
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) return {};
  try {
    const parsed: unknown = JSON.parse(text);
    return isPlainObject(parsed) ? parsed : {};
  } catch {
    return { message: text.slice(0, 200) };
  }
}

let ttsQuotaCooldownUntil = 0;

function applyTtsQuotaCooldown(retryAfterSeconds?: number): void {
  const retrySec = retryAfterSeconds && retryAfterSeconds > 0 ? retryAfterSeconds : 900;
  const boundedCooldownMs = Math.min(Math.max(retrySec, 60), 1800) * 1000;
  ttsQuotaCooldownUntil = Date.now() + boundedCooldownMs;
}

function createApiError(message: string, opts: ApiErrorOptions = {}): ApiError {
  return new ApiError(message, opts);
}

function parseSystemStatus(raw: unknown): SystemStatus {
  if (!isPlainObject(raw)) {
    return { ...DEFAULT_SYSTEM_STATUS, supportedVoices: [...DEFAULT_SYSTEM_STATUS.supportedVoices] };
  }
  const voices = Array.isArray(raw.supportedVoices)
    ? raw.supportedVoices.filter((v): v is string => typeof v === 'string' && Boolean(v.trim()))
    : [];
  return {
    isKeyConfigured: Boolean(raw.isKeyConfigured),
    model: typeof raw.model === 'string' && raw.model.trim() ? raw.model : DEFAULT_SYSTEM_STATUS.model,
    ttsModel:
      typeof raw.ttsModel === 'string' && raw.ttsModel.trim()
        ? raw.ttsModel
        : DEFAULT_SYSTEM_STATUS.ttsModel,
    transcribeModel:
      typeof raw.transcribeModel === 'string' && raw.transcribeModel.trim()
        ? raw.transcribeModel
        : DEFAULT_SYSTEM_STATUS.transcribeModel,
    supportedVoices: voices.length > 0 ? voices : [...DEFAULT_SYSTEM_STATUS.supportedVoices],
  };
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit & { timeoutMs?: number } = {}
): Promise<Response> {
  const { timeoutMs = 30000, signal: externalSignal, ...fetchOpts } = options;
  const controller = new AbortController();
  let timedOut = false;

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort(new DOMException('Request timed out', 'TimeoutError'));
  }, timeoutMs);

  const onExternalAbort = () => controller.abort(externalSignal?.reason);
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  try {
    return await fetch(url, { ...fetchOpts, signal: controller.signal });
  } catch (err: unknown) {
    if (timedOut && !externalSignal?.aborted) {
      throw createApiError(
        'The AI server took too long to respond. Please try sending your message again.',
        { status: 504, code: 'TIMEOUT', name: 'TimeoutError' }
      );
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export const api = {
  isTtsInCooldown(): boolean {
    return Date.now() < ttsQuotaCooldownUntil;
  },

  resetTtsCooldown(): void {
    ttsQuotaCooldownUntil = 0;
  },

  async getStatus(signal?: AbortSignal): Promise<SystemStatus> {
    try {
      const res = await fetchWithTimeout(apiUrl('/api/status'), { timeoutMs: 8000, signal });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        throw new Error(`Status check failed: ${res.status} ${res.statusText}`);
      }
      return parseSystemStatus(await res.json());
    } catch (err: unknown) {
      if (signal?.aborted) {
        return { ...DEFAULT_SYSTEM_STATUS, supportedVoices: [...DEFAULT_SYSTEM_STATUS.supportedVoices] };
      }
      console.warn('Backend status check error:', getErrorMessage(err, 'Unable to reach status endpoint'));
      return { ...DEFAULT_SYSTEM_STATUS, supportedVoices: [...DEFAULT_SYSTEM_STATUS.supportedVoices] };
    }
  },

  async sendMessage(
    params: {
      message: string;
      history: ChatMessage[];
      personality: CompanionPersonality;
      language: CompanionLanguage;
      userName?: string;
      characterId?: string;
    },
    signal?: AbortSignal
  ): Promise<ChatResponse> {
    const maxAttempts = 2;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      if (signal?.aborted) {
        throw signal.reason || new DOMException('Aborted', 'AbortError');
      }

      if (attempt > 0) {
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(resolve, 650);
          signal?.addEventListener(
            'abort',
            () => {
              clearTimeout(timer);
              reject(signal.reason || new DOMException('Aborted', 'AbortError'));
            },
            { once: true }
          );
        });
      }

      const res = await fetchWithTimeout(apiUrl('/api/chat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
        signal,
        timeoutMs: 48000,
      });

      const data = await parseJsonSafe(res);
      if (!res.ok) {
        const err = createApiError(
          readOptionalString(data.message) || readOptionalString(data.error) || 'Failed to send message',
          {
            status: res.status,
            code: readOptionalString(data.error),
            retryAfterSeconds: readOptionalNumber(data.retryAfterSeconds),
            requestId: readRequestId(res),
          }
        );
        const isTransient = res.status === 502 || res.status === 503 || res.status === 504;
        if (isTransient && attempt < maxAttempts - 1) {
          lastError = err;
          continue;
        }
        throw err;
      }

      const rawReply =
        typeof data.reply === 'string'
          ? data.reply
          : typeof data.text === 'string'
          ? data.text
          : '';
      if (!rawReply.trim()) {
        const emptyErr = createApiError(
          'Ātmiya could not form a response right now. Please try sending your message again.',
          {
            status: 502,
            code: 'EMPTY_RESPONSE',
            requestId: readRequestId(res),
          }
        );
        if (attempt < maxAttempts - 1) {
          lastError = emptyErr;
          continue;
        }
        throw emptyErr;
      }

      const normalized = normalizeStructuredEmotionPayload(data);
      return {
        reply: normalized.text,
        emotion: normalized.emotion,
        intensity: normalized.intensity,
        gesture: normalized.gesture,
        timestamp:
          typeof data.timestamp === 'string' && data.timestamp
            ? data.timestamp
            : new Date().toISOString(),
      };
    }

    throw (
      lastError ||
      createApiError('Failed to send message. Please try again.', {
        status: 502,
        code: 'EMPTY_RESPONSE',
      })
    );
  },

  async generateTTS(
    params: {
      text: string;
      voice?: string;
      style?: string;
      characterId?: string;
      language?: CompanionLanguage;
      voiceSelectionMode?: 'auto' | 'manual';
    },
    signal?: AbortSignal
  ): Promise<TTSResponse> {
    if (api.isTtsInCooldown()) {
      throw createApiError('Gemini TTS is temporarily in quota cooldown.', {
        status: 429,
        code: 'TTS_QUOTA_COOLDOWN',
      });
    }

    const res = await fetchWithTimeout(apiUrl('/api/tts'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal,
      timeoutMs: 25000,
    });

    const data = await parseJsonSafe(res);
    if (!res.ok) {
      const errCode = readOptionalString(data.error);
      const retryAfterSeconds = readOptionalNumber(data.retryAfterSeconds);
      if (res.status === 429 || errCode === 'TTS_QUOTA_EXCEEDED' || errCode === 'QUOTA_EXCEEDED') {
        applyTtsQuotaCooldown(retryAfterSeconds);
      }
      throw createApiError(readOptionalString(data.message) || errCode || 'TTS generation failed', {
        status: res.status,
        code: errCode,
        retryAfterSeconds,
        requestId: readRequestId(res),
      });
    }
    return {
      audioBase64: typeof data.audioBase64 === 'string' ? data.audioBase64 : '',
      mimeType: typeof data.mimeType === 'string' ? data.mimeType : 'audio/wav',
      voice: typeof data.voice === 'string' ? data.voice : params.voice || 'Kore',
      characterId: typeof data.characterId === 'string' ? data.characterId : undefined,
      voicePreference:
        data.voicePreference === 'masculine' || data.voicePreference === 'feminine'
          ? data.voicePreference
          : undefined,
      isFallback: typeof data.isFallback === 'boolean' ? data.isFallback : undefined,
    };
  },

  async streamTTS(
    params: {
      text: string;
      voice?: string;
      style?: string;
      characterId?: string;
      language?: CompanionLanguage;
      voiceSelectionMode?: 'auto' | 'manual';
    },
    signal?: AbortSignal
  ): Promise<AsyncGenerator<TtsStreamChunk, void, unknown>> {
    if (api.isTtsInCooldown()) {
      throw createApiError('Gemini TTS is temporarily in quota cooldown.', {
        status: 429,
        code: 'TTS_QUOTA_COOLDOWN',
      });
    }

    const res = await fetchWithTimeout(apiUrl('/api/tts/stream'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal,
      timeoutMs: 25000,
    });

    if (!res.ok) {
      const data = await parseJsonSafe(res);
      const errCode = readOptionalString(data.error);
      const retryAfterSeconds = readOptionalNumber(data.retryAfterSeconds);
      if (res.status === 429 || errCode === 'TTS_QUOTA_EXCEEDED' || errCode === 'QUOTA_EXCEEDED') {
        applyTtsQuotaCooldown(retryAfterSeconds);
      }
      throw createApiError(readOptionalString(data.message) || errCode || 'Streaming TTS failed', {
        status: res.status,
        code: errCode,
        retryAfterSeconds,
        requestId: readRequestId(res),
      });
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    // If proxy/backend returned unary WAV JSON instead of NDJSON, adapt seamlessly
    if (contentType.includes('application/json') && !contentType.includes('ndjson')) {
      const jsonData = await parseJsonSafe(res);
      if (typeof jsonData.audioBase64 === 'string' && jsonData.audioBase64) {
        return (async function* singleWavFallback(): AsyncGenerator<TtsStreamChunk, void, unknown> {
          throw createApiError('STREAM_RETURNED_UNARY_WAV', {
            code: 'STREAM_UNSUPPORTED_PAYLOAD',
          });
        })();
      }
    }

    if (!res.body || typeof res.body.getReader !== 'function') {
      throw createApiError('Streaming body unavailable in this environment.', {
        code: 'STREAM_UNAVAILABLE',
      });
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();

    async function* iterateNdjson(): AsyncGenerator<TtsStreamChunk, void, unknown> {
      let buffer = '';
      try {
        while (true) {
          if (signal?.aborted) {
            throw signal.reason || new DOMException('Aborted', 'AbortError');
          }
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let nlIdx = buffer.indexOf('\n');
          while (nlIdx !== -1) {
            const line = buffer.slice(0, nlIdx).trim();
            buffer = buffer.slice(nlIdx + 1);
            nlIdx = buffer.indexOf('\n');
            if (!line) continue;

            let parsed: NdjsonStreamEvent;
            try {
              const rawParsed: unknown = JSON.parse(line);
              if (!isPlainObject(rawParsed) || typeof rawParsed.type !== 'string') {
                continue;
              }
              parsed = rawParsed as unknown as NdjsonStreamEvent;
            } catch {
              continue;
            }

            if (parsed.type === 'chunk' && typeof parsed.audioBase64 === 'string' && parsed.audioBase64) {
              yield {
                audioBase64: parsed.audioBase64,
                sampleRate:
                  typeof parsed.sampleRate === 'number' && parsed.sampleRate > 0
                    ? parsed.sampleRate
                    : 24000,
              };
            } else if (parsed.type === 'error') {
              if (parsed.error === 'TTS_QUOTA_EXCEEDED' || parsed.error === 'QUOTA_EXCEEDED') {
                applyTtsQuotaCooldown(parsed.retryAfterSeconds);
              }
              throw createApiError(parsed.message || 'Streaming TTS interrupted.', {
                code: parsed.error || 'TTS_ERROR',
                retryAfterSeconds: parsed.retryAfterSeconds,
                requestId: readRequestId(res),
              });
            } else if (parsed.type === 'done') {
              return;
            }
          }
        }

        const trailing = buffer.trim();
        if (trailing) {
          try {
            const rawTrailing: unknown = JSON.parse(trailing);
            if (
              isPlainObject(rawTrailing) &&
              rawTrailing.type === 'chunk' &&
              typeof rawTrailing.audioBase64 === 'string' &&
              rawTrailing.audioBase64
            ) {
              yield {
                audioBase64: rawTrailing.audioBase64,
                sampleRate:
                  typeof rawTrailing.sampleRate === 'number' && rawTrailing.sampleRate > 0
                    ? rawTrailing.sampleRate
                    : 24000,
              };
            }
          } catch {
            // ignore trailing incomplete fragment
          }
        }
      } finally {
        try {
          await reader.cancel();
        } catch {
          // ignore
        }
      }
    }

    return iterateNdjson();
  },

  async transcribeAudio(
    audioBase64: string,
    mimeType = 'audio/webm',
    signal?: AbortSignal
  ): Promise<string> {
    const res = await fetchWithTimeout(apiUrl('/api/transcribe'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ audioBase64, mimeType }),
      signal,
      timeoutMs: 30000,
    });

    const data = await parseJsonSafe(res);
    if (!res.ok) {
      const errCode = readOptionalString(data.error);
      throw createApiError(readOptionalString(data.message) || errCode || 'Transcription failed', {
        status: res.status,
        code: errCode,
        retryAfterSeconds: readOptionalNumber(data.retryAfterSeconds),
        requestId: readRequestId(res),
      });
    }
    return typeof data.text === 'string' ? data.text : '';
  },
};
