/**
 * Structured monitoring facade — request-scoped correlation + latency.
 */
import { incr, timing } from "./metrics";
import type { CorrelationIds } from "./types";

export function newIds(seed: Partial<CorrelationIds> = {}): CorrelationIds {
  const rand = () => Math.random().toString(36).slice(2, 10);
  const now = Date.now().toString(36);
  return {
    request_id: seed.request_id ?? `req_${now}_${rand()}`,
    correlation_id: seed.correlation_id ?? `corr_${now}_${rand()}`,
    workflow_id: seed.workflow_id,
    execution_id: seed.execution_id,
    trace_id: seed.trace_id ?? `trc_${now}_${rand()}`,
    span_id: seed.span_id ?? `spn_${rand()}`,
    user_id: seed.user_id,
    tenant_id: seed.tenant_id,
  };
}

export async function monitor<T>(
  name: string,
  fn: () => Promise<T> | T,
  tags?: Record<string, string>,
): Promise<T> {
  const t = Date.now();
  try {
    const value = await fn();
    incr(`${name}.success`, 1, tags);
    timing(`${name}.duration_ms`, Date.now() - t, tags);
    return value;
  } catch (error) {
    incr(`${name}.failure`, 1, tags);
    timing(`${name}.duration_ms`, Date.now() - t, tags);
    throw error;
  }
}

export function logStructured(
  level: "debug" | "info" | "warn" | "error",
  message: string,
  data?: Record<string, unknown>,
) {
  const line = { level, message, timestamp: new Date().toISOString(), ...data };
  const fn =
    level === "error" ? console.error : level === "warn" ? console.warn : console.log;
  // eslint-disable-next-line no-console
  fn(JSON.stringify(line));
}
