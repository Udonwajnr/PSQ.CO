import "server-only";

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const SENSITIVE =
  /pass(word|wd)?|signature|secret|token|authorization|cookie|api[-_]?key|card|cvv|otp|(^|_)uri$/i;

/** Strips credentials embedded in connection strings, e.g. in driver errors. */
const scrub = (text) => text.replace(/([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, "$1[redacted]@");

function serialize(value, depth = 0) {
  if (typeof value === "string") return scrub(value);
  if (value === null || typeof value !== "object") return value;
  if (value instanceof Date) return value.toISOString();
  if (depth > 4) return "[truncated]";
  if (value instanceof Error) {
    return {
      name: value.name,
      code: value.code,
      message: scrub(value.message),
      stack: value.stack && scrub(value.stack),
      cause: value.cause && serialize(value.cause, depth + 1),
    };
  }
  if (Array.isArray(value)) return value.map((v) => serialize(v, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k, SENSITIVE.test(k) ? "[redacted]" : serialize(v, depth + 1)]),
  );
}

function write(level, message, context = {}) {
  const threshold = LEVELS[process.env.LOG_LEVEL] ?? LEVELS.info;
  if (LEVELS[level] < threshold) return;
  const line = JSON.stringify({ level, time: new Date().toISOString(), message, ...serialize(context) });
  (level === "error" ? console.error : level === "warn" ? console.warn : console.log)(line);
}

/** One JSON object per line. Sentry can be added here without touching callers. */
export const logger = {
  debug: (message, context) => write("debug", message, context),
  info: (message, context) => write("info", message, context),
  warn: (message, context) => write("warn", message, context),
  error: (message, context) => write("error", message, context),
};
