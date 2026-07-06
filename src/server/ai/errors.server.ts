// Typed AI errors. Never include raw provider responses, stack traces, or
// API keys in `message` — only safe user-facing copy. Provider details go in
// server logs (omitting the key) inside the gemini provider itself.

export type AIErrorCode =
  | "no_key"
  | "invalid_input"
  | "rate_limited"
  | "timeout"
  | "upstream"
  | "provider_auth"
  | "credits_exhausted"
  | "blocked"
  | "unauthorized"
  | "model_unavailable"
  | "unknown";

export class AIError extends Error {
  code: AIErrorCode;
  status: number;
  debug?: Record<string, unknown>;
  constructor(code: AIErrorCode, message: string, status = 500, debug?: Record<string, unknown>) {
    super(message);
    this.name = "AIError";
    this.code = code;
    this.status = status;
    this.debug = debug;
  }
}

export function toJsonResponse(err: unknown): Response {
  if (err instanceof AIError) {
    return new Response(
      JSON.stringify({ error: { code: err.code, message: err.message } }),
      { status: err.status, headers: { "content-type": "application/json" } },
    );
  }
  return new Response(
    JSON.stringify({ error: { code: "unknown", message: "Something went wrong." } }),
    { status: 500, headers: { "content-type": "application/json" } },
  );
}

export function safeLog(scope: string, info: Record<string, unknown>) {
  // Strip anything that looks like an api key from values before logging.
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(info)) {
    if (typeof v === "string" && (k.toLowerCase().includes("key") || v.length > 80 && /^[A-Za-z0-9_\-]{30,}$/.test(v))) {
      clean[k] = "[redacted]";
    } else {
      clean[k] = v;
    }
  }
  // eslint-disable-next-line no-console
  console.log(`[ai:${scope}]`, clean);
}
