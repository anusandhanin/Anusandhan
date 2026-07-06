// Gemini Developer API provider. Server-only.
// Reads GEMINI_API_KEY at call time. Never imported by client code.

import { AIError, safeLog } from "./errors.server";
import type {
  AIGenerateOptions,
  AIJsonOptions,
  AIMessage,
  AIProvider,
} from "./provider.server";

const DEFAULT_MODEL = "gemini-2.5-flash";
const TIMEOUT_MS = 30_000;

type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

type GeminiContent = { role: "user" | "model"; parts: GeminiPart[] };

function bytesToBase64(bytes: Uint8Array): string {
  // Chunk to avoid call-stack issues on large files.
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  // btoa is available in workerd/Node 18+.
  return btoa(binary);
}

function toGeminiContents(messages: AIMessage[]): { contents: GeminiContent[]; system?: string } {
  const systemParts: string[] = [];
  const contents: GeminiContent[] = [];
  for (const m of messages) {
    if (m.role === "system") {
      if (m.content) systemParts.push(m.content);
      continue;
    }
    const parts: GeminiPart[] = [];
    if (m.content) parts.push({ text: m.content });
    for (const a of m.attachments ?? []) {
      parts.push({ inlineData: { mimeType: a.mimeType, data: bytesToBase64(a.data) } });
    }
    if (parts.length === 0) continue;
    contents.push({ role: m.role === "assistant" ? "model" : "user", parts });
  }
  return { contents, system: systemParts.join("\n\n") || undefined };
}

function getKey(): string {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AIError("no_key", "AI service is not configured.", 500, { provider: "gemini", model: DEFAULT_MODEL });
  return key;
}

function providerDebug(model: string, status?: number, responseText?: string) {
  let providerResponse: unknown = responseText?.slice(0, 2_000) ?? null;
  if (responseText) {
    try {
      providerResponse = JSON.parse(responseText);
    } catch { /* keep text snippet */ }
  }
  return { provider: "gemini", model, providerStatus: status, providerResponse };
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

async function callGemini(
  model: string,
  path: string,
  body: Record<string, unknown>,
  external: AbortSignal | undefined,
  attempt = 0,
): Promise<Response> {
  const key = getKey();
  const separator = path.includes("?") ? "&" : "?";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${path}${separator}key=${encodeURIComponent(key)}`;
  const { signal, cancel } = combineSignal(TIMEOUT_MS, external);
  // Phase: request — always log the exact model string being sent upstream.
  safeLog("gemini", { phase: "request", model, path, attempt });
  try {
    const res = await fetch(
      url,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal,
      },
    );
    if (res.status === 429 || (res.status >= 500 && res.status < 600)) {
      if (attempt < 2) {
        const backoff = 400 * Math.pow(2, attempt) + Math.floor(Math.random() * 400);
        await new Promise((r) => setTimeout(r, backoff));
        cancel();
        return callGemini(model, path, body, external, attempt + 1);
      }
      const text = await res.text().catch(() => "");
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
      safeLog("gemini", { status: res.status, snippet: text.slice(0, 400) });
      // Extract human-readable detail from Gemini's error envelope so the
      // client sees something more useful than "Your request couldn't be processed."
      let detail = "";
      try {
        const j = JSON.parse(text) as { error?: { message?: string; status?: string } };
        if (j?.error?.message) detail = j.error.message.slice(0, 240);
      } catch { /* ignore */ }
      const notAvailable = /not\s+available|not\s+found|unknown\s+model|no\s+such\s+model|invalid\s+model/i.test(
        `${detail} ${text}`,
      );
      if (notAvailable) {
        throw new AIError(
          "model_unavailable",
          `Model "${model}" is not available upstream. ${detail}`.trim(),
          res.status || 400,
          providerDebug(model, res.status, text),
        );
      }
      if (res.status === 400) {
        throw new AIError("invalid_input", detail || "The AI rejected this request. Try a shorter prompt or different file.", 400, providerDebug(model, res.status, text));
      }
      if (res.status === 401 || res.status === 403) throw new AIError("provider_auth", "AI service rejected the request.", res.status, providerDebug(model, res.status, text));
      throw new AIError("upstream", detail || "AI service error.", 502, providerDebug(model, res.status, text));
    }
    return res;
  } catch (err) {
    if (err instanceof AIError) throw err;
    if ((err as { name?: string }).name === "AbortError") {
      throw new AIError("timeout", "The AI request timed out.", 504, providerDebug(model));
    }
    safeLog("gemini", { error: String(err) });
    throw new AIError("upstream", "AI service is unreachable.", 502, providerDebug(model));
  } finally {
    cancel();
  }
}

function extractText(json: unknown): string {
  const candidates = (json as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> }; finishReason?: string }> }).candidates;
  if (!candidates || candidates.length === 0) return "";
  const finish = candidates[0]?.finishReason;
  if (finish === "SAFETY" || finish === "BLOCKLIST") {
    throw new AIError("blocked", "The response was blocked by safety filters.", 400);
  }
  return (candidates[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
}

export function createGeminiProvider(model: string = DEFAULT_MODEL): AIProvider {
  return {
    name: `gemini:${model}`,

    async generate(opts: AIGenerateOptions): Promise<string> {
      const { contents, system } = toGeminiContents(opts.messages);
      const body: Record<string, unknown> = {
        contents,
        generationConfig: {
          temperature: opts.temperature ?? 0.7,
          maxOutputTokens: opts.maxOutputTokens ?? 2048,
        },
      };
      if (system || opts.system) {
        body.systemInstruction = { role: "system", parts: [{ text: [opts.system, system].filter(Boolean).join("\n\n") }] };
      }
      const res = await callGemini(model, `${model}:generateContent`, body, opts.signal);
      return extractText(await res.json());
    },

    async *stream(opts: AIGenerateOptions): AsyncIterable<string> {
      const { contents, system } = toGeminiContents(opts.messages);
      const body: Record<string, unknown> = {
        contents,
        generationConfig: {
          temperature: opts.temperature ?? 0.7,
          maxOutputTokens: opts.maxOutputTokens ?? 2048,
        },
      };
      if (system || opts.system) {
        body.systemInstruction = { role: "system", parts: [{ text: [opts.system, system].filter(Boolean).join("\n\n") }] };
      }
      const res = await callGemini(model, `${model}:streamGenerateContent?alt=sse`, body, opts.signal);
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
            const text = extractText(JSON.parse(payload));
            if (text) yield text;
          } catch (err) {
            if (err instanceof AIError) throw err;
            // ignore partial json
          }
        }
      }
    },

    async json<T>(opts: AIJsonOptions<T>): Promise<T> {
      const { contents, system } = toGeminiContents(opts.messages);
      const body: Record<string, unknown> = {
        contents,
        generationConfig: {
          temperature: opts.temperature ?? 0.4,
          maxOutputTokens: opts.maxOutputTokens ?? 4096,
          responseMimeType: "application/json",
          responseSchema: opts.schema,
        },
      };
      if (system || opts.system) {
        body.systemInstruction = { role: "system", parts: [{ text: [opts.system, system].filter(Boolean).join("\n\n") }] };
      }
      const res = await callGemini(model, `${model}:generateContent`, body, opts.signal);
      const text = extractText(await res.json());
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new AIError("upstream", "AI returned an unparseable response.", 502);
      }
      if (opts.parse) {
        try {
          return opts.parse(parsed);
        } catch {
          throw new AIError("upstream", "AI response failed validation.", 502);
        }
      }
      return parsed as T;
    },
  };
}
