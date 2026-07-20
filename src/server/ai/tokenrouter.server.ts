// TokenRouter provider (OpenAI-compatible chat completions). Server-only.
// Reads TOKENROUTER_API_KEY at call time. Never imported by client code.
//
// Endpoint: https://api.tokenrouter.com/v1
// Default text model: z-ai/glm-5.2-free
//
// Text-only. Image/PDF attachments are described as text so vision surfaces
// keep routing through Gemini/gateway per models.config.ts.

import { AIError, safeLog } from "./errors.server";
import type {
  AIGenerateOptions,
  AIJsonOptions,
  AIMessage,
  AIProvider,
} from "./provider.server";

const BASE_URL = "https://api.tokenrouter.com/v1";
export const TOKENROUTER_DEFAULT_MODEL =
  process.env.TOKENROUTER_MODEL || "z-ai/glm-5.2-free";
const TIMEOUT_MS = 30_000;

type OAIContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

type OAIMessage = {
  role: "system" | "user" | "assistant";
  content: string | OAIContentPart[];
};

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function toOAIMessages(system: string | undefined, messages: AIMessage[]): OAIMessage[] {
  const out: OAIMessage[] = [];
  const sysParts: string[] = [];
  if (system) sysParts.push(system);
  for (const m of messages) {
    if (m.role === "system" && m.content) sysParts.push(m.content);
  }
  if (sysParts.length) out.push({ role: "system", content: sysParts.join("\n\n") });

  for (const m of messages) {
    if (m.role === "system") continue;
    const parts: OAIContentPart[] = [];
    if (m.content) parts.push({ type: "text", text: m.content });
    for (const a of m.attachments ?? []) {
      if (a.mimeType.startsWith("image/")) {
        parts.push({
          type: "image_url",
          image_url: { url: `data:${a.mimeType};base64,${bytesToBase64(a.data)}` },
        });
      } else {
        parts.push({ type: "text", text: `[attachment omitted: ${a.name} (${a.mimeType})]` });
      }
    }
    if (parts.length === 0) continue;
    const content: string | OAIContentPart[] =
      parts.length === 1 && parts[0].type === "text" ? parts[0].text : parts;
    out.push({ role: m.role === "assistant" ? "assistant" : "user", content });
  }
  return out;
}

function getKey(): string {
  const key = process.env.TOKENROUTER_API_KEY;
  if (!key) {
    throw new AIError(
      "no_key",
      "TokenRouter is not configured. Add TOKENROUTER_API_KEY in Lovable Secrets.",
      500,
      { provider: "tokenrouter", model: TOKENROUTER_DEFAULT_MODEL },
    );
  }
  return key;
}

function providerDebug(model: string, status?: number, responseText?: string) {
  let providerResponse: unknown = responseText?.slice(0, 2_000) ?? null;
  if (responseText) {
    try { providerResponse = JSON.parse(responseText); } catch { /* keep snippet */ }
  }
  return { provider: "tokenrouter", model, providerStatus: status, providerResponse };
}

function combineSignal(timeoutMs: number, external?: AbortSignal): { signal: AbortSignal; cancel: () => void } {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new AIError("timeout", "The AI request timed out.", 504)), timeoutMs);
  if (external) {
    if (external.aborted) ctrl.abort(external.reason);
    else external.addEventListener("abort", () => ctrl.abort(external.reason), { once: true });
  }
  return { signal: ctrl.signal, cancel: () => clearTimeout(timer) };
}

async function callTR(
  body: Record<string, unknown>,
  model: string,
  external: AbortSignal | undefined,
  attempt = 0,
): Promise<Response> {
  const key = getKey();
  const { signal, cancel } = combineSignal(TIMEOUT_MS, external);
  const url = `${BASE_URL}/chat/completions`;
  const isStream = body.stream === true;
  safeLog("tokenrouter", { phase: "request", url, model, stream: isStream, attempt });
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(body),
      signal,
    });
    if (res.status === 429 || (res.status >= 500 && res.status < 600)) {
      if (attempt < 2) {
        const backoff = 400 * Math.pow(2, attempt) + Math.floor(Math.random() * 400);
        await new Promise((r) => setTimeout(r, backoff));
        cancel();
        return callTR(body, model, external, attempt + 1);
      }
      const text = await res.text().catch(() => "");
      throw new AIError(
        res.status === 429 ? "rate_limited" : "upstream",
        res.status === 429
          ? "TokenRouter is rate-limited. Please try again in a moment."
          : "TokenRouter had a hiccup. Please try again.",
        res.status,
        providerDebug(model, res.status, text),
      );
    }
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      let detail = "";
      try {
        const j = JSON.parse(text) as { error?: { message?: string } | string };
        if (typeof j?.error === "string") detail = j.error.slice(0, 240);
        else if (j?.error?.message) detail = j.error.message.slice(0, 240);
      } catch { /* ignore */ }
      if (res.status === 400) throw new AIError("invalid_input", detail || "TokenRouter rejected this request.", 400, providerDebug(model, res.status, text));
      if (res.status === 401 || res.status === 403) throw new AIError("provider_auth", detail || "TokenRouter rejected the API key.", res.status, providerDebug(model, res.status, text));
      if (res.status === 402) throw new AIError("credits_exhausted", "TokenRouter is out of credits.", 402, providerDebug(model, res.status, text));
      if (res.status === 404) throw new AIError("model_unavailable", `Model "${model}" not found on TokenRouter. ${detail}`.trim(), 404, providerDebug(model, res.status, text));
      throw new AIError("upstream", detail || "TokenRouter service error.", 502, providerDebug(model, res.status, text));
    }
    return res;
  } catch (err) {
    if (err instanceof AIError) throw err;
    if ((err as { name?: string }).name === "AbortError") {
      throw new AIError("timeout", "TokenRouter request timed out.", 504, providerDebug(model));
    }
    safeLog("tokenrouter", { phase: "fetch_failed", url, model, error: String(err) });
    throw new AIError("upstream", "TokenRouter is unreachable.", 502, providerDebug(model));
  } finally {
    cancel();
  }
}

function extractText(json: unknown): string {
  const choices = (json as { choices?: Array<{ message?: { content?: string }; finish_reason?: string }> }).choices;
  if (!choices || choices.length === 0) return "";
  const finish = choices[0]?.finish_reason;
  if (finish === "content_filter") {
    throw new AIError("blocked", "The response was blocked by safety filters.", 400);
  }
  return choices[0]?.message?.content ?? "";
}

export function createTokenRouterProvider(model: string = TOKENROUTER_DEFAULT_MODEL): AIProvider {
  return {
    name: `tokenrouter:${model}`,

    async generate(opts: AIGenerateOptions): Promise<string> {
      const body: Record<string, unknown> = {
        model,
        messages: toOAIMessages(opts.system, opts.messages),
        temperature: opts.temperature ?? 0.7,
        max_tokens: opts.maxOutputTokens ?? 2048,
      };
      const res = await callTR(body, model, opts.signal);
      return extractText(await res.json());
    },

    async *stream(opts: AIGenerateOptions): AsyncIterable<string> {
      const body: Record<string, unknown> = {
        model,
        messages: toOAIMessages(opts.system, opts.messages),
        temperature: opts.temperature ?? 0.7,
        max_tokens: opts.maxOutputTokens ?? 2048,
        stream: true,
      };
      const res = await callTR(body, model, opts.signal);
      if (!res.body) return;
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let idx: number;
        while ((idx = buf.indexOf("\n")) !== -1) {
          const line = buf.slice(0, idx).trim();
          buf = buf.slice(idx + 1);
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const parsed = JSON.parse(payload) as {
              choices?: Array<{ delta?: { content?: string }; finish_reason?: string }>;
            };
            const finish = parsed.choices?.[0]?.finish_reason;
            if (finish === "content_filter") {
              throw new AIError("blocked", "The response was blocked by safety filters.", 400);
            }
            const delta = parsed.choices?.[0]?.delta?.content;
            if (delta) yield delta;
          } catch (err) {
            if (err instanceof AIError) throw err;
          }
        }
      }
    },

    async json<T>(opts: AIJsonOptions<T>): Promise<T> {
      const body: Record<string, unknown> = {
        model,
        messages: toOAIMessages(opts.system, opts.messages),
        temperature: opts.temperature ?? 0.4,
        max_tokens: opts.maxOutputTokens ?? 4096,
        response_format: { type: "json_object" },
      };
      const res = await callTR(body, model, opts.signal);
      const text = extractText(await res.json());
      if (!text.trim()) throw new AIError("upstream", "TokenRouter returned an empty response.", 502, providerDebug(model));
      let parsed: unknown;
      try { parsed = JSON.parse(text); }
      catch { throw new AIError("upstream", "TokenRouter returned unparseable JSON.", 502, providerDebug(model, undefined, text)); }
      if (opts.parse) {
        try { return opts.parse(parsed); }
        catch { throw new AIError("upstream", "TokenRouter response failed validation.", 502, providerDebug(model)); }
      }
      return parsed as T;
    },
  };
}

/** Simple health probe: POST a 1-token "ping" and report success + latency. */
export async function tokenRouterHealth(): Promise<{
  ok: boolean;
  provider: "tokenrouter";
  model: string;
  latencyMs?: number;
  error?: string;
}> {
  const model = TOKENROUTER_DEFAULT_MODEL;
  const started = Date.now();
  try {
    const provider = createTokenRouterProvider(model);
    const text = await provider.generate({
      messages: [{ role: "user", content: "ping" }],
      maxOutputTokens: 8,
      temperature: 0,
    });
    return { ok: text.length >= 0, provider: "tokenrouter", model, latencyMs: Date.now() - started };
  } catch (err) {
    const msg = err instanceof AIError ? `${err.code}: ${err.message}` : String(err);
    return { ok: false, provider: "tokenrouter", model, latencyMs: Date.now() - started, error: msg };
  }
}
