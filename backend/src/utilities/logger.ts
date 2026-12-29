/**
 * Structured, redacted logger utility.
 * Strips known sensitive field names before serializing metadata so credentials,
 * cookies, tokens, and database URIs never reach logs.
 */
const REDACTED_KEYS = new Set([
  "password",
  "token",
  "authorization",
  "cookie",
  "set-cookie",
  "mongodb_uri",
  "mongouri",
  "secret",
  "apikey",
  "api_key",
  "email",
  "phone",
  "address"
]);

export function redactMetadata(input: Record<string, unknown>): Record<string, unknown> {
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      safe[key] = "[REDACTED]";
    } else if (value instanceof Error) {
      safe[key] = { name: value.name, message: value.message };
    } else if (value && typeof value === "object" && !Array.isArray(value)) {
      safe[key] = redactMetadata(value as Record<string, unknown>);
    } else {
      safe[key] = value;
    }
  }
  return safe;
}

type LogLevel = "debug" | "info" | "warn" | "error";

export interface Logger {
  debug(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
}

function writeLog(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
  const payload = {
    level,
    time: new Date().toISOString(),
    msg: message,
    ...(meta ? { meta: redactMetadata(meta) } : {})
  };
  const line = JSON.stringify(payload) + "\n";
  if (level === "error" || level === "warn") {
    process.stderr.write(line);
  } else {
    process.stdout.write(line);
  }
}

export const logger: Logger = {
  debug: (message, meta) => writeLog("debug", message, meta),
  info: (message, meta) => writeLog("info", message, meta),
  warn: (message, meta) => writeLog("warn", message, meta),
  error: (message, meta) => writeLog("error", message, meta)
};
