// Provider selector. NaraRouter is the default text AI provider.
// Switch by env: AI_PROVIDER = "nararouter" | "gemini" | "openai" | "tokenrouter".
// Frontend stays untouched; only this file changes when migrating providers.

import { createGeminiProvider } from "./gemini.server";
import { createOpenAIProvider } from "./openai.server";
import { createNaraRouterProvider } from "./nararouter.server";
import { createTokenRouterProvider, TOKENROUTER_DEFAULT_MODEL } from "./tokenrouter.server";
import { AIError, safeLog } from "./errors.server";
import type { AIProvider, AIGenerateOptions, AIJsonOptions } from "./provider.server";

type ProviderName = "nararouter" | "gemini" | "openai" | "tokenrouter";

function build(name: ProviderName, model?: string): AIProvider {
  if (name === "openai") return createOpenAIProvider(model);
  if (name === "gemini") return createGeminiProvider(model);
  if (name === "tokenrouter") return createTokenRouterProvider(model);
  return createNaraRouterProvider(model);
}

// Error codes that should trigger automatic fallback to the next provider.
const FALLBACK_CODES = new Set([
  "no_key",
  "rate_limited",
  "upstream",
  "timeout",
  "provider_auth",
  "credits_exhausted",
  "model_unavailable",
]);

function withFallback(primary: AIProvider, fallback: AIProvider): AIProvider {
  const shouldFallback = (err: unknown) =>
    err instanceof AIError && FALLBACK_CODES.has(err.code);

  return {
    name: `${primary.name}->${fallback.name}`,
    async generate(opts: AIGenerateOptions) {
      try { return await primary.generate(opts); }
      catch (err) {
        if (!shouldFallback(err)) throw err;
        safeLog("provider-fallback", { primary: primary.name, fallback: fallback.name, reason: (err as AIError).code });
        return fallback.generate(opts);
      }
    },
    async *stream(opts: AIGenerateOptions) {
      try {
        for await (const chunk of primary.stream(opts)) yield chunk;
      } catch (err) {
        if (!shouldFallback(err)) throw err;
        safeLog("provider-fallback", { primary: primary.name, fallback: fallback.name, reason: (err as AIError).code, method: "stream" });
        for await (const chunk of fallback.stream(opts)) yield chunk;
      }
    },
    async json<T>(opts: AIJsonOptions<T>) {
      try { return await primary.json<T>(opts); }
      catch (err) {
        if (!shouldFallback(err)) throw err;
        safeLog("provider-fallback", { primary: primary.name, fallback: fallback.name, reason: (err as AIError).code, method: "json" });
        return fallback.json<T>(opts);
      }
    },
  };
}

export function getAIProvider(opts?: { model?: string }): AIProvider {
  const which = (process.env.AI_PROVIDER || "nararouter").toLowerCase() as ProviderName;

  if (which === "tokenrouter") {
    // Text-only surfaces route through TokenRouter with automatic fallback to
    // NaraRouter (then implicitly Gemini) so no feature breaks if TokenRouter
    // is down, rate-limited, or unconfigured.
    const primary = createTokenRouterProvider(opts?.model ?? TOKENROUTER_DEFAULT_MODEL);
    const fallback = createNaraRouterProvider();
    return withFallback(primary, fallback);
  }

  if (which === "openai") return createOpenAIProvider(opts?.model);
  if (which === "gemini") return createGeminiProvider(opts?.model);
  return createNaraRouterProvider(opts?.model);
}

export type { AIProvider } from "./provider.server";
export type { AIMessage, AIAttachment, AIGenerateOptions, AIJsonOptions } from "./provider.server";
