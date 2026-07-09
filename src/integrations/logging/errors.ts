/**
 * Error normalization (Prompt 21.2).
 *
 * Convert arbitrary thrown values into a typed `NormalizedError` so the
 * logger, metrics store, and diagnostics API all see the same shape and
 * never leak stack traces to end users.
 */

import type { NormalizedError, NormalizedErrorCategory } from "@/integrations/monitoring/types";
import { getCurrentRequestContext } from "./request";

interface MaybeCoded {
  code?: string;
  status?: number;
  provider?: string;
  name?: string;
}

function categorize(err: unknown): NormalizedErrorCategory {
  const e = err as MaybeCoded;
  const code = (e?.code ?? "").toString().toLowerCase();
  const status = e?.status ?? 0;
  if (code === "rate_limit" || status === 429) return "rate_limit";
  if (code === "credits" || status === 402) return "credits";
  if (code === "validation") return "validation";
  if (code === "config") return "config";
  if (code === "provider" || (status >= 500 && status < 600)) return "provider";
  if (err instanceof TypeError && /fetch/i.test(err.message)) return "network";
  if (err instanceof Error && /timeout/i.test(err.message)) return "timeout";
  return "unknown";
}

export function normalizeError(err: unknown, route?: string): NormalizedError {
  const ctx = getCurrentRequestContext();
  const e = err as MaybeCoded;
  const message =
    err instanceof Error ? err.message : typeof err === "string" ? err : "unknown error";
  return {
    category: categorize(err),
    message: message.slice(0, 500),
    code: e?.code,
    status: e?.status,
    provider: e?.provider,
    route: route ?? ctx?.route,
    correlationId: ctx?.correlationId,
    timestamp: new Date().toISOString(),
  };
}

/** Safe user-facing message — never expose stack traces or codes. */
export function toUserMessage(err: unknown): string {
  const n = normalizeError(err);
  switch (n.category) {
    case "rate_limit":
      return "You're going a little fast. Please retry in a moment.";
    case "credits":
      return "AI credits are exhausted. Please upgrade or add credits.";
    case "validation":
      return "The request could not be processed. Please review your input.";
    case "timeout":
      return "The service took too long to respond. Please try again.";
    case "network":
      return "Network error. Please check your connection and retry.";
    case "provider":
      return "An upstream provider is having trouble. Please retry shortly.";
    case "config":
      return "The service is temporarily unavailable.";
    default:
      return "Something went wrong. Please try again.";
  }
}
