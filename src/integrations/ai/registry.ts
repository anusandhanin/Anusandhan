/**
 * Provider registry + capability router (server-only).
 *
 * The registry is the single source of truth for available providers and
 * their models. The router picks the best model for a request based on
 * required capabilities, budget preference, and context needs.
 */
import type {
  AIProviderAdapter,
  AIProviderId,
  AIModelSpec,
  AIGenerateRequest,
  AICapability,
} from "./types";
import {
  lovableGeminiAdapter,
  lovableOpenAIAdapter,
} from "./providers/lovable-gateway.server";

const registry = new Map<AIProviderId, AIProviderAdapter>();

function register(adapter: AIProviderAdapter) {
  registry.set(adapter.id, adapter);
}

register(lovableGeminiAdapter);
register(lovableOpenAIAdapter);

export function listProviders(): AIProviderAdapter[] {
  return [...registry.values()];
}

export function getProvider(id: AIProviderId): AIProviderAdapter {
  const p = registry.get(id);
  if (!p) throw new Error(`Unknown provider: ${id}`);
  return p;
}

export function findModel(modelId: string): { adapter: AIProviderAdapter; model: AIModelSpec } | null {
  for (const adapter of registry.values()) {
    const model = adapter.models.find((m) => m.id === modelId);
    if (model) return { adapter, model };
  }
  return null;
}

function score(model: AIModelSpec, need: AICapability[], req: AIGenerateRequest): number {
  const missing = need.filter((c) => !model.capabilities.includes(c));
  if (missing.length > 0) return -Infinity;
  const promptTokens = req.messages.reduce((n, m) => n + Math.ceil(m.content.length / 4), 0);
  if (promptTokens > model.contextTokens * 0.8) return -Infinity;

  // Prefer cheap when caller flagged "cheap", fast when "fast".
  const cheap = need.includes("cheap") ? -model.costPer1kInput * 5 : -model.costPer1kInput;
  const fast = need.includes("fast") ? (model.capabilities.includes("fast") ? 2 : 0) : 0;
  const reasoning = need.includes("reasoning") && model.capabilities.includes("reasoning") ? 1.5 : 0;
  const vision = need.includes("vision") && model.capabilities.includes("vision") ? 1 : 0;
  return cheap + fast + reasoning + vision;
}

export function selectModels(req: AIGenerateRequest): Array<{ adapter: AIProviderAdapter; model: AIModelSpec }> {
  if (req.modelOverride) {
    const hit = findModel(req.modelOverride);
    return hit ? [hit] : [];
  }
  const need = req.capabilities ?? ["text"];
  const scored: Array<{ adapter: AIProviderAdapter; model: AIModelSpec; s: number }> = [];
  for (const adapter of registry.values()) {
    for (const model of adapter.models) {
      const s = score(model, need, req);
      if (s > -Infinity) scored.push({ adapter, model, s });
    }
  }
  scored.sort((a, b) => b.s - a.s);
  return scored.map(({ adapter, model }) => ({ adapter, model }));
}
