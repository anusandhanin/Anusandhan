/**
 * Structured logger — thin facade over `console` that batches into the
 * existing observability platform's event collector when available.
 *
 * Additive. Import as `import { log } from "@/lib/reliability/observability"`.
 */

import { getObservability, METRIC } from "@/lib/observability";

type Level = "debug" | "info" | "warn" | "error";

interface LogPayload {
  level: Level;
  event: string;
  message?: string;
  data?: Record<string, unknown>;
  durationMs?: number;
}

function emit({ level, event, message, data, durationMs }: LogPayload) {
  const record = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(message ? { message } : {}),
    ...(durationMs != null ? { durationMs } : {}),
    ...(data ?? {}),
  };
  const line = `[${level}] ${event}${message ? ` — ${message}` : ""}`;
  if (level === "error") console.error(line, record);
  else if (level === "warn") console.warn(line, record);
  else console.info(line, record);

  try {
    const obs = getObservability();
    obs.events.record({
      name: event,
      level,
      attributes: record,
    });
    if (level === "error") {
      obs.metrics.counter(METRIC.provider.error, 1, { event });
    }
  } catch {
    /* observability optional */
  }
}

export const log = {
  debug: (event: string, data?: Record<string, unknown>) =>
    emit({ level: "debug", event, data }),
  info: (event: string, data?: Record<string, unknown>) =>
    emit({ level: "info", event, data }),
  warn: (event: string, message?: string, data?: Record<string, unknown>) =>
    emit({ level: "warn", event, message, data }),
  error: (event: string, message?: string, data?: Record<string, unknown>) =>
    emit({ level: "error", event, message, data }),
  /**
   * Time an async operation and log both success + failure with duration.
   * Never swallows the underlying error.
   */
  async time<T>(event: string, fn: () => Promise<T>, data?: Record<string, unknown>): Promise<T> {
    const start = performance.now();
    try {
      const value = await fn();
      emit({ level: "info", event: `${event}.ok`, durationMs: Math.round(performance.now() - start), data });
      return value;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      emit({
        level: "error",
        event: `${event}.fail`,
        message,
        durationMs: Math.round(performance.now() - start),
        data,
      });
      throw err;
    }
  },
};
