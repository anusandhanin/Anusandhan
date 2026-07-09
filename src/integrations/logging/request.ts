/**
 * Per-request context storage (Prompt 21.2).
 *
 * Cloudflare Workers do not expose Node's AsyncLocalStorage broadly, so we
 * use a lightweight module-scoped "current" pointer that is entered/exited
 * around request handlers. Callers use `withRequestContext(ctx, fn)` — the
 * inner logic reads via `getCurrentRequestContext()` and every log entry
 * automatically picks up requestId/correlationId/userId.
 */

import type { RequestContext } from "@/integrations/monitoring/types";

let current: RequestContext | undefined;

export function generateRequestId(): string {
  const g = globalThis as { crypto?: { randomUUID?: () => string } };
  if (g.crypto?.randomUUID) return g.crypto.randomUUID();
  return `req_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export function createRequestContext(
  init: Partial<RequestContext> & Pick<RequestContext, "route" | "method"> = { route: "unknown", method: "GET" },
): RequestContext {
  const requestId = init.requestId ?? generateRequestId();
  return {
    requestId,
    correlationId: init.correlationId ?? requestId,
    route: init.route,
    method: init.method,
    userId: init.userId,
    sessionId: init.sessionId,
    startedAt: init.startedAt ?? Date.now(),
  };
}

export function getCurrentRequestContext(): RequestContext | undefined {
  return current;
}

export async function withRequestContext<T>(ctx: RequestContext, fn: () => Promise<T> | T): Promise<T> {
  const prev = current;
  current = ctx;
  try {
    return await fn();
  } finally {
    current = prev;
  }
}

export function extractRequestContextFromHeaders(headers: Headers, route?: string, method?: string): RequestContext {
  const correlationId =
    headers.get("x-correlation-id") ??
    headers.get("x-request-id") ??
    headers.get("traceparent")?.split("-")[1] ??
    undefined;
  return createRequestContext({
    correlationId,
    route,
    method,
  });
}
