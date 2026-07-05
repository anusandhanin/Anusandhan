// Provider selector. NaraRouter is the default text AI provider.
// Switch by env: AI_PROVIDER = "nararouter" | "gemini" | "openai".
// Frontend stays untouched; only this file changes when migrating providers.

import { createGeminiProvider } from "./gemini.server";
import { createOpenAIProvider } from "./openai.server";
import { createNaraRouterProvider } from "./nararouter.server";
import type { AIProvider } from "./provider.server";

export function getAIProvider(opts?: { model?: string }): AIProvider {
  const which = (process.env.AI_PROVIDER || "nararouter").toLowerCase();
  if (which === "openai") return createOpenAIProvider(opts?.model);
  if (which === "gemini") return createGeminiProvider(opts?.model);
  return createNaraRouterProvider(opts?.model);
}

export type { AIProvider } from "./provider.server";
export type { AIMessage, AIAttachment, AIGenerateOptions, AIJsonOptions } from "./provider.server";
