/**
 * Structured logger for the Growth & Community platform.
 *
 * Additive, dependency-free, safe on server + client. Emits a single JSON
 * line per event so log aggregators can index by `correlationId`, `flow`,
 * and `event` without custom parsers.
 */

export type GrowthFlow =
  | "referral"
  | "campaign"
  | "reward"
  | "notification"
  | "raman"
  | "community"
  | "cron"
  | "analytics";

export type GrowthLevel = "debug" | "info" | "warn" | "error";

export interface GrowthLogFields {
  flow: GrowthFlow;
  event: string;
  correlationId?: string;
  userId?: string;
  level?: GrowthLevel;
  message?: string;
  data?: Record<string, unknown>;
  error?: unknown;
}

const REDACT_KEYS = new Set([
  "password",
  "token",
  "access_token",
  "refresh_token",
  "apikey",
  "authorization",
  "secret",
]);

function redact(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(redact);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = REDACT_KEYS.has(k.toLowerCase()) ? "[redacted]" : redact(v);
  }
  return out;
}

function serializeError(err: unknown): Record<string, unknown> | undefined {
  if (!err) return undefined;
  if (err instanceof Error) {
    return { name: err.name, message: err.message, stack: err.stack };
  }
  return { value: String(err) };
}

/**
 * Generate a correlation ID safe for use across server + browser.
 * Falls back to a timestamp+random string when `crypto.randomUUID`
 * is unavailable.
 */
export function newCorrelationId(): string {
  const g = globalThis as { crypto?: { randomUUID?: () => string } };
  if (g.crypto?.randomUUID) return g.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function logGrowthEvent(fields: GrowthLogFields): void {
  const level: GrowthLevel = fields.level ?? "info";
  const payload = {
    ts: new Date().toISOString(),
    level,
    flow: fields.flow,
    event: fields.event,
    correlationId: fields.correlationId,
    userId: fields.userId,
    message: fields.message,
    data: fields.data ? redact(fields.data) : undefined,
    error: serializeError(fields.error),
  };
  const line = JSON.stringify(payload);
  // eslint-disable-next-line no-console
  const sink =
    level === "error"
      ? console.error
      : level === "warn"
        ? console.warn
        : level === "debug"
          ? console.debug
          : console.log;
  sink(line);
}

/**
 * Bind a correlation ID + flow to reduce call-site noise.
 */
export function createGrowthLogger(flow: GrowthFlow, correlationId?: string) {
  const cid = correlationId ?? newCorrelationId();
  return {
    correlationId: cid,
    log: (event: string, extra: Omit<GrowthLogFields, "flow" | "event" | "correlationId"> = {}) =>
      logGrowthEvent({ flow, event, correlationId: cid, ...extra }),
  };
}
