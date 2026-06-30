export type AIDebugFailureType =
  | "Gemini/OpenAI API error"
  | "Rate limit (429)"
  | "Authentication/API key issue (401/403)"
  | "Server error (500)"
  | "Timeout"
  | "Network error"
  | "Attachment validation error"
  | "Unknown";

export type AIDebugEntry = {
  id: string;
  endpoint: "/api/ai/generate" | "/api/ai/chat";
  surface?: string;
  provider?: string;
  model?: string;
  requestStarted: string;
  responseReceived?: string;
  httpStatus?: number;
  errorCode?: string;
  errorMessage?: string;
  failureType?: AIDebugFailureType;
  request?: unknown;
  response?: unknown;
  providerResponse?: unknown;
  stack?: string;
  attempt?: number;
};

declare global {
  interface Window {
    __ANUSANDHAN_AI_DEBUG__?: AIDebugEntry[];
  }
}

export const AI_DEBUG_ENABLED = import.meta.env.DEV;

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (!value || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    const lower = key.toLowerCase();
    if (lower.includes("authorization") || lower.includes("token") || lower.includes("key") || lower.includes("secret")) {
      out[key] = "[redacted]";
    } else if (typeof raw === "string" && /^https?:\/\/.+token=|signature=|key=/i.test(raw)) {
      out[key] = "[redacted-url]";
    } else {
      out[key] = redact(raw);
    }
  }
  return out;
}

export function classifyAIFailure(status?: number, code?: string, message?: string): AIDebugFailureType {
  const normalized = `${code ?? ""} ${message ?? ""}`.toLowerCase();
  if (status === 429 || code === "rate_limited") return "Rate limit (429)";
  if (status === 401 || status === 403 || code === "unauthorized" || code === "provider_auth" || code === "no_key") {
    return "Authentication/API key issue (401/403)";
  }
  if (code === "timeout" || normalized.includes("timeout") || status === 504) return "Timeout";
  if (code === "network" || normalized.includes("network") || normalized.includes("connection")) return "Network error";
  if (code === "invalid_input" || normalized.includes("file") || normalized.includes("attachment")) {
    return "Attachment validation error";
  }
  if (typeof status === "number" && status >= 500) return "Server error (500)";
  if (code === "upstream" || code === "blocked" || normalized.includes("provider")) return "Gemini/OpenAI API error";
  return "Unknown";
}

export function publishAIDebug(entry: AIDebugEntry) {
  if (!AI_DEBUG_ENABLED || typeof window === "undefined") return;
  const safe = redact(entry) as AIDebugEntry;
  window.__ANUSANDHAN_AI_DEBUG__ = [safe, ...(window.__ANUSANDHAN_AI_DEBUG__ ?? [])].slice(0, 25);
  window.dispatchEvent(new CustomEvent("anusandhan:ai-debug", { detail: safe }));

  const label = `[AI Debug] ${safe.endpoint} ${safe.httpStatus ?? "pending"}${safe.errorCode ? ` · ${safe.errorCode}` : ""}`;
  console.groupCollapsed(label);
  console.log("Provider:", safe.provider ?? "unknown");
  console.log("Model:", safe.model ?? "unknown");
  console.log("Request started:", safe.requestStarted);
  console.log("Response received:", safe.responseReceived ?? "pending");
  console.log("HTTP status:", safe.httpStatus ?? "pending");
  console.log("Failure type:", safe.failureType ?? "none");
  console.log("Error code:", safe.errorCode ?? "none");
  console.log("Error message:", safe.errorMessage ?? "none");
  console.log("Complete request:", safe.request);
  console.log("Complete response:", safe.response);
  if (safe.providerResponse) console.log("Provider response:", safe.providerResponse);
  if (safe.stack) console.log("Stack trace:", safe.stack);
  if (safe.errorCode || safe.errorMessage) {
    const error = new Error(safe.errorMessage ?? "AI request failed") as Error & {
      code?: string;
      status?: number;
      providerResponse?: unknown;
    };
    error.code = safe.errorCode;
    error.status = safe.httpStatus;
    error.providerResponse = safe.providerResponse;
    if (safe.stack) error.stack = safe.stack;
    console.error("Actual error object:", error);
  }
  console.groupEnd();
}

export function logAIError(error: unknown, context: Partial<AIDebugEntry>) {
  if (!AI_DEBUG_ENABLED) return;
  const err = error as Error & { code?: string; status?: number; response?: unknown; providerResponse?: unknown };
  publishAIDebug({
    id: context.id ?? crypto.randomUUID(),
    endpoint: context.endpoint ?? "/api/ai/generate",
    requestStarted: context.requestStarted ?? new Date().toISOString(),
    responseReceived: context.responseReceived ?? new Date().toISOString(),
    httpStatus: context.httpStatus ?? err.status,
    errorCode: context.errorCode ?? err.code,
    errorMessage: context.errorMessage ?? err.message,
    failureType: context.failureType ?? classifyAIFailure(context.httpStatus ?? err.status, context.errorCode ?? err.code, context.errorMessage ?? err.message),
    request: context.request,
    response: context.response ?? err.response,
    providerResponse: context.providerResponse ?? err.providerResponse,
    stack: context.stack ?? err.stack,
    provider: context.provider,
    model: context.model,
    surface: context.surface,
    attempt: context.attempt,
  });
  console.error("[AI Debug] Raw error object", error);
}