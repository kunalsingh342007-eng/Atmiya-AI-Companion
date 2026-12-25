import dotenv from 'dotenv';

export const PLACEHOLDER_API_KEYS = new Set([
  'MY_GEMINI_API_KEY',
  'YOUR_GEMINI_API_KEY',
  'REPLACE_ME',
]);

export const VALID_PERSONALITIES = [
  'calm',
  'friendly',
  'reflective',
  'study',
  'creative',
] as const;

export type ServerPersonality = (typeof VALID_PERSONALITIES)[number];

export const VALID_LANGUAGES = ['auto', 'en', 'hi', 'hinglish'] as const;
export type ServerLanguage = (typeof VALID_LANGUAGES)[number];

export const VALID_TTS_VOICES = ['Kore', 'Puck', 'Fenrir', 'Zephyr', 'Charon'] as const;
export type ServerTtsVoice = (typeof VALID_TTS_VOICES)[number];

export const SERVER_MODELS = {
  chatPrimary: 'gemini-4-hydrogen',
  chatFallback: 'gemini-3.1-flash-lite',
  tts: 'gemini-3.8-flash-lite-tts',
  transcribe: 'gemini-3.5-transcribe',
} as const;

export const SERVER_SUPPORTED_LOCALES = ['hi-IN', 'en-IN', 'en-US', 'hinglish'] as const;

export const isServerlessRuntime = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NOW_REGION
);

let dotenvLoaded = false;

export function loadLocalEnvOnce(): void {
  if (isServerlessRuntime || dotenvLoaded) return;
  dotenvLoaded = true;
  try {
    dotenv.config();
  } catch {
    // Ignore missing/unreadable .env files
  }
}

export function isValidGeminiApiKey(apiKey: string | undefined): apiKey is string {
  if (!apiKey) return false;
  const trimmed = apiKey.trim();
  if (!trimmed) return false;
  return !PLACEHOLDER_API_KEYS.has(trimmed);
}

export function parsePort(rawPort: string | undefined, defaultPort = 3000): {
  port: number;
  invalid: boolean;
} {
  if (rawPort === undefined || rawPort.trim() === '') {
    return { port: defaultPort, invalid: false };
  }
  const trimmed = rawPort.trim();
  if (!/^\d+$/.test(trimmed)) {
    return { port: defaultPort, invalid: true };
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    return { port: defaultPort, invalid: true };
  }
  return { port: parsed, invalid: false };
}

export function parseAllowedOrigins(rawOrigins: string | undefined): {
  origins: Set<string>;
  rejected: string[];
} {
  const origins = new Set<string>();
  const rejected: string[] = [];

  if (!rawOrigins || !rawOrigins.trim()) {
    return { origins, rejected };
  }

  for (const entry of rawOrigins.split(',')) {
    const trimmed = entry.trim().replace(/\/+$/, '');
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        origins.add(parsed.origin);
      } else {
        rejected.push(trimmed);
      }
    } catch {
      rejected.push(trimmed);
    }
  }

  return { origins, rejected };
}

export function sanitizeLogText(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z_-]{16,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/([?&](?:key|api_key|token|auth)=)[^&\s]+/gi, '$1[REDACTED]')
    .slice(0, 240);
}

export interface ServerLogContext {
  status?: number;
  requestId?: string;
}

export function logServerError(
  route: string,
  category: string,
  err: unknown,
  statusOrContext?: number | ServerLogContext
): void {
  const ctx: ServerLogContext =
    typeof statusOrContext === 'number' ? { status: statusOrContext } : statusOrContext ?? {};

  const record =
    typeof err === 'object' && err !== null ? (err as Record<string, unknown>) : undefined;
  const errorName =
    err instanceof Error && err.name
      ? err.name
      : typeof record?.name === 'string' && record.name
      ? record.name
      : 'Error';
  const errorCode =
    typeof record?.code === 'string' || typeof record?.code === 'number'
      ? String(record.code)
      : undefined;
  const rawMessage =
    err instanceof Error && err.message
      ? err.message
      : typeof record?.message === 'string' && record.message
      ? record.message
      : typeof err === 'string' && err
      ? err
      : 'Unexpected server error';

  console.error(
    JSON.stringify({
      level: 'error',
      timestamp: new Date().toISOString(),
      route,
      category,
      ...(ctx.requestId ? { requestId: ctx.requestId } : {}),
      ...(ctx.status ? { status: ctx.status } : {}),
      errorName,
      ...(errorCode ? { errorCode } : {}),
      message: sanitizeLogText(rawMessage),
    })
  );
}

export function logServerWarn(
  route: string,
  category: string,
  message: string,
  statusOrContext?: number | ServerLogContext
): void {
  const ctx: ServerLogContext =
    typeof statusOrContext === 'number' ? { status: statusOrContext } : statusOrContext ?? {};

  console.warn(
    JSON.stringify({
      level: 'warn',
      timestamp: new Date().toISOString(),
      route,
      category,
      ...(ctx.requestId ? { requestId: ctx.requestId } : {}),
      ...(ctx.status ? { status: ctx.status } : {}),
      message: sanitizeLogText(message),
    })
  );
}

export interface ResolvedServerConfig {
  port: number;
  portInvalid: boolean;
  allowedOrigins: Set<string>;
  rejectedOrigins: string[];
  isProduction: boolean;
  isServerless: boolean;
}

export function getServerConfig(argv: readonly string[] = process.argv): ResolvedServerConfig {
  const { port, invalid: portInvalid } = parsePort(process.env.PORT, 3000);
  const { origins: allowedOrigins, rejected: rejectedOrigins } = parseAllowedOrigins(
    process.env.ALLOWED_ORIGIN
  );
  const isProduction =
    process.env.NODE_ENV === 'production' || argv.includes('--production');

  return {
    port,
    portInvalid,
    allowedOrigins,
    rejectedOrigins,
    isProduction,
    isServerless: isServerlessRuntime,
  };
}
