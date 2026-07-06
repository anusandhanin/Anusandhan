// NaraRouter provider (OpenAI-compatible chat completions). Server-only.
// Reads NARAROUTER_API_KEY at call time. Never imported by client code.
//
// Endpoint: https://router.bynara.id/v1
// Default text model: mistral-large

import { AIError, safeLog } from "./errors.server";
import type {
  AIGenerateOptions,
  AIJsonOptions,
  AIMessage,
  AIProvider,
} from "./provider.server";

const BASE_URL = "https://router.bynara.id/v1";
const DEFAULT_MODEL = "kimi-k2.7-code-free";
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
    if (m.role === "system") {
      if (m.content) sysParts.push(m.content);
    }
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
        // Non-image attachments (PDF, audio, etc.) aren't supported on
        // OpenAI-compatible chat routes — mention their presence so the model
        // can acknowledge instead of silently dropping them.
        parts.push({ type: "text", text: `[attachment omitted: ${a.name} (${a.mimeType})]` });
      }
    }
    if (parts.length === 0) continue;
    // If only a single text part, collapse to string for maximum compatibility.
    const content: string | OAIContentPart[] =
      parts.length === 1 && parts[0].type === "text" ? parts[0].text : parts;
    out.push({ role: m.role === "assistant" ? "assistant" : "user", content });
  }
  return out;
}

function getKey(): string {
  const key = process.env.NARAROUTER_API_KEY;
  if (!key) {
    throw new AIError("no_key", "AI service is not configured.", 500, {
      provider: "nararouter",
      model: DEFAULT_MODEL,
    });
  }
  return key;
}

function providerDebug(model: string, status?: number, responseText?: string) {
  let providerResponse: unknown = responseText?.slice(0, 2_000) ?? null;
  if (responseText) {
    try { providerResponse = JSON.parse(responseText); } catch { /* keep snippet */ }
  }
  return { provider: "nararouter", model, providerStatus: status, providerResponse };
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

function headersToObject(h: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  h.forEach((v, k) => {
    const lk = k.toLowerCase();
    if (lk === "authorization" || lk === "cookie" || lk === "set-cookie") return;
    out[k] = v;
  });
  return out;
}

function redactBodyForLog(body: Record<string, unknown>): Record<string, unknown> {
  // The API key is only in the Authorization header, never the body — but be
  // defensive in case a caller ever adds one.
  const clone: Record<string, unknown> = { ...body };
  for (const k of Object.keys(clone)) {
    if (/api[_-]?key|authorization|secret|token/i.test(k)) clone[k] = "[redacted]";
  }
  return clone;
}

async function callNara(
  body: Record<string, unknown>,
  model: string,
  external: AbortSignal | undefined,
  attempt = 0,
): Promise<Response> {
  const key = getKey();
  const { signal, cancel } = combineSignal(TIMEOUT_MS, external);
  const url = `${BASE_URL}/chat/completions`;
  const isStream = body.stream === true;
  // Phase: request — always log the exact model string being sent upstream.
  safeLog("nararouter", { phase: "request", url, model, stream: isStream, attempt });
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
        return callNara(body, model, external, attempt + 1);
      }
      const text = await res.text().catch(() => "");
      safeLog("nararouter", {
        phase: "http_error",
        url,
        model,
        stream: isStream,
        status: res.status,
        statusText: res.statusText,
        responseHeaders: headersToObject(res.headers),
        responseBody: text,
        requestBody: redactBodyForLog(body),
      });
      throw new AIError(
        res.status === 429 ? "rate_limited" : "upstream",
        res.status === 429
          ? "We're getting a lot of requests right now. Please try again in a moment."
          : "The AI service had a hiccup. Please try again.",
        res.status,
        providerDebug(model, res.status, text),
      );
    }
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      safeLog("nararouter", {
        phase: "http_error",
        url,
        model,
        stream: isStream,
        status: res.status,
        statusText: res.statusText,
        responseHeaders: headersToObject(res.headers),
        responseBody: text,
        requestBody: redactBodyForLog(body),
      });
      let detail = "";
      let parsedBody: unknown = null;
      try {
        parsedBody = JSON.parse(text);
        const j = parsedBody as { error?: { message?: string } | string };
        if (typeof j?.error === "string") detail = j.error.slice(0, 240);
        else if (j?.error?.message) detail = j.error.message.slice(0, 240);
      } catch { /* ignore */ }
      // Surface "model not available / not found" clearly in AI Debug with the exact model id.
      const notAvailable = /not\s+available|not\s+found|unknown\s+model|no\s+such\s+model|invalid\s+model/i.test(
        `${detail} ${text}`,
      );
      if (notAvailable) {
        // Try to extract a suggested replacement model or a list of available models from the raw body.
        let suggestedModel: string | undefined;
        let availableModels: string[] | undefined;
        try {
          const b = parsedBody as Record<string, unknown> | null;
          const err = (b?.error ?? {}) as Record<string, unknown>;
          const pools: unknown[] = [
            (b as Record<string, unknown> | null)?.suggested_model,
            (b as Record<string, unknown> | null)?.suggestion,
            err?.suggested_model,
            err?.suggestion,
            err?.did_you_mean,
          ];
          for (const p of pools) if (typeof p === "string" && !suggestedModel) suggestedModel = p;
          const lists: unknown[] = [
            (b as Record<string, unknown> | null)?.available_models,
            (b as Record<string, unknown> | null)?.models,
            err?.available_models,
            err?.models,
          ];
          for (const l of lists) {
            if (Array.isArray(l) && !availableModels) {
              availableModels = l
                .map((x) => (typeof x === "string" ? x : (x as { id?: string })?.id))
                .filter((x): x is string => typeof x === "string");
            }
          }
          if (!suggestedModel) {
            const m = /did you mean\s+["']?([\w./:-]+)["']?/i.exec(`${detail} ${text}`);
            if (m) suggestedModel = m[1];
          }
        } catch { /* best-effort */ }

        throw new AIError(
          "model_unavailable",
          `Model "${model}" is not available upstream. ${detail}`.trim(),
          res.status || 400,
          {
            provider: "nararouter",
            endpoint: url,
            model,
            providerStatus: res.status,
            statusText: res.statusText,
            responseHeaders: headersToObject(res.headers),
            // Untruncated raw body per diagnostics spec.
            providerResponseRaw: text,
            providerResponse: parsedBody ?? text,
            requestBody: redactBodyForLog(body),
            ...(suggestedModel ? { suggestedModel } : {}),
            ...(availableModels ? { availableModels } : {}),
          },
        );
      }

      if (res.status === 400) {
        throw new AIError("invalid_input", detail || "The AI rejected this request.", 400, providerDebug(model, res.status, text));
      }
      if (res.status === 401 || res.status === 403) {
        throw new AIError("provider_auth", detail || "AI service rejected the request.", res.status, providerDebug(model, res.status, text));
      }
      if (res.status === 402) {
        throw new AIError(
          "credits_exhausted",
          "The AI provider is out of credits. Ask an admin to top up NaraRouter, then try again.",
          402,
          providerDebug(model, res.status, text),
        );
      }
      throw new AIError("upstream", detail || "AI service error.", 502, providerDebug(model, res.status, text));
    }
    return res;
  } catch (err) {
    if (err instanceof AIError) throw err;
    if ((err as { name?: string }).name === "AbortError") {
      throw new AIError("timeout", "The AI request timed out.", 504, providerDebug(model));
    }
    safeLog("nararouter", {
      phase: "fetch_failed",
      url,
      model,
      stream: isStream,
      requestBody: redactBodyForLog(body),
      error: String(err),
    });
    throw new AIError("upstream", "AI service is unreachable.", 502, providerDebug(model));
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

export function createNaraRouterProvider(model: string = DEFAULT_MODEL): AIProvider {
  return {
    name: `nararouter:${model}`,

    async generate(opts: AIGenerateOptions): Promise<string> {
      const body: Record<string, unknown> = {
        model,
        messages: toOAIMessages(opts.system, opts.messages),
        temperature: opts.temperature ?? 0.7,
        max_tokens: opts.maxOutputTokens ?? 2048,
      };
      const res = await callNara(body, model, opts.signal);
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
      const res = await callNara(body, model, opts.signal);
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
            // ignore partial json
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
      const MAX_JSON_RETRIES = 2;
      for (let attempt = 0; attempt <= MAX_JSON_RETRIES; attempt++) {
        const res = await callNara(body, model, opts.signal);
        const text = extractText(await res.json());
        if (!text.trim()) {
          if (attempt < MAX_JSON_RETRIES) {
            await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
            continue;
          }
          throw new AIError("upstream", "AI returned an empty response.", 502, providerDebug(model));
        }
        let parsed: unknown;
        try {
          parsed = JSON.parse(text);
        } catch {
          if (attempt < MAX_JSON_RETRIES) {
            await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
            continue;
          }
          throw new AIError("upstream", "AI returned an unparseable response.", 502, providerDebug(model, undefined, text));
        }
        if (opts.parse) {
          try { return opts.parse(parsed); }
          catch { throw new AIError("upstream", "AI response failed validation.", 502, providerDebug(model)); }
        }
        return parsed as T;
      }
      throw new AIError("upstream", "AI response failed after retries.", 502, providerDebug(model));
    },
  };
}
