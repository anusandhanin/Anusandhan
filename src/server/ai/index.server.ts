// Provider selector. Switch by env: AI_PROVIDER = "gemini" | "openai".
// Frontend stays untouched; only this file changes when migrating providers.

import { createGeminiProvider } from "./gemini.server";
import { createOpenAIProvider } from "./openai.server";
import type { AIProvider } from "./provider.server";

export function getAIProvider(opts?: { model?: string }): AIProvider {
  const which = (process.env.AI_PROVIDER || "gemini").toLowerCase();
  if (which === "openai") return createOpenAIProvider(opts?.model);
  return createGeminiProvider(opts?.model);
}

export type { AIProvider } from "./provider.server";
export type { AIMessage, AIAttachment, AIGenerateOptions, AIJsonOptions } from "./provider.server";
