type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_RANK: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const REDACTED_KEYS = new Set([
  'password',
  'passwordhash',
  'code',
  'token',
  'secret',
  'authorization',
  'cookie',
]);

function redactValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactValue);
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value)) {
      out[key] = REDACTED_KEYS.has(key.toLowerCase()) ? '[REDACTED]' : redactValue(nested);
    }
    return out;
  }
  return value;
}

export interface Logger {
  debug(message: string, meta?: Record<string, unknown>, requestId?: string): void;
  info(message: string, meta?: Record<string, unknown>, requestId?: string): void;
  warn(message: string, meta?: Record<string, unknown>, requestId?: string): void;
  error(message: string, meta?: Record<string, unknown>, requestId?: string): void;
}

function writeLog(
  level: LogLevel,
  minLevel: LogLevel,
  moduleName: string,
  message: string,
  meta?: Record<string, unknown>,
  requestId?: string,
): void {
  if (LEVEL_RANK[level] < LEVEL_RANK[minLevel]) {
    return;
  }
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    module: moduleName,
    ...(requestId ? { requestId } : {}),
    message,
    ...(meta ? { meta: redactValue(meta) } : {}),
  };
  const line = `${JSON.stringify(entry)}\n`;
  if (level === 'error' || level === 'warn') {
    process.stderr.write(line);
    return;
  }
  process.stdout.write(line);
}

export function createLogger(moduleName: string, minLevel: LogLevel = 'info'): Logger {
  return {
    debug: (message, meta, requestId) =>
      writeLog('debug', minLevel, moduleName, message, meta, requestId),
    info: (message, meta, requestId) =>
      writeLog('info', minLevel, moduleName, message, meta, requestId),
    warn: (message, meta, requestId) =>
      writeLog('warn', minLevel, moduleName, message, meta, requestId),
    error: (message, meta, requestId) =>
      writeLog('error', minLevel, moduleName, message, meta, requestId),
  };
}
