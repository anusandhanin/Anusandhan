/**
 * Sensitive-field masking for structured log serialization (Prompt 21.2).
 *
 * Never allow secrets to reach a log line. `serializeForLog` recursively
 * walks the payload, masks keys that look sensitive, and truncates deep
 * strings so a runaway response body cannot blow up the log buffer.
 */

const SENSITIVE_KEY = /(api[_-]?key|password|passwd|secret|token|jwt|cookie|set-cookie|authorization|refresh[_-]?token|access[_-]?token|client[_-]?secret|private[_-]?key|card[_-]?number|cvv|ssn|otp)/i;

const MAX_STRING = 4_000;
const MAX_DEPTH = 6;
const MAX_ARRAY = 100;

export function maskString(value: string): string {
  if (value.length <= 8) return "***";
  return `${value.slice(0, 2)}***${value.slice(-2)}`;
}

export function serializeForLog(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…[truncated]` : value;
  }
  if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") {
    return typeof value === "bigint" ? value.toString() : value;
  }
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack?.split("\n").slice(0, 6).join("\n") };
  }
  if (depth >= MAX_DEPTH) return "[max-depth]";
  if (Array.isArray(value)) {
    const arr = value.slice(0, MAX_ARRAY).map((v) => serializeForLog(v, depth + 1, seen));
    if (value.length > MAX_ARRAY) arr.push(`[+${value.length - MAX_ARRAY} more]`);
    return arr;
  }
  if (typeof value === "object") {
    if (seen.has(value as object)) return "[circular]";
    seen.add(value as object);
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY.test(k)) {
        out[k] = typeof v === "string" ? maskString(v) : "***";
      } else {
        out[k] = serializeForLog(v, depth + 1, seen);
      }
    }
    return out;
  }
  return String(value);
}

export function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(serializeForLog(value));
  } catch {
    return '"[unserializable]"';
  }
}
