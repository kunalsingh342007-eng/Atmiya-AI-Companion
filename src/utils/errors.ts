export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function getErrorName(err: unknown): string {
  if (err instanceof Error && err.name) {
    return err.name;
  }
  if (isPlainObject(err) && typeof err.name === 'string' && err.name) {
    return err.name;
  }
  return 'Error';
}

export function getErrorMessage(err: unknown, fallback = 'An unexpected error occurred.'): string {
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  if (typeof err === 'string' && err.trim()) {
    return err;
  }
  if (isPlainObject(err) && typeof err.message === 'string' && err.message.trim()) {
    return err.message;
  }
  return fallback;
}

export function getErrorCode(err: unknown): string | undefined {
  if (!isPlainObject(err)) return undefined;
  if (typeof err.code === 'string' && err.code) return err.code;
  if (typeof err.code === 'number') return String(err.code);
  return undefined;
}
