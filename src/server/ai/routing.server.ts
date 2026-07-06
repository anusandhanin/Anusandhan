// Smart routing: choose the best provider/model chain per task kind.
// Optimizes for quality, latency, and cost. Chains are ORDERED — the first
// provider is preferred; subsequent entries are failover targets.
//
// Environment overrides:
//   AI_PROVIDER=gemini|openai|nararouter  -> forces primary provider.
//   AI_DEFAULT_MODEL=<id>                 -> forces primary model (nararouter).
//
// All chains end with best-effort fallbacks so a single provider outage
// doesn't take the feature down.

import type { ProviderKey, ProviderSpec, TaskKind } from "./resilience.server";

// Model presets. Kept in one place so upgrades are a one-line change.
const NARA_FAST = "kimi-k2.7-code-free";
const NARA_REASONING = "kimi-k2.7-code-free"; // swap when a reasoning model is provisioned
const NARA_LONG = "kimi-k2.7-code-free";      // swap when a long-context model is provisioned
const GEMINI_FLASH = "gemini-2.5-flash";
const GEMINI_PRO = "gemini-2.5-pro";

type ChainMap = Partial<Record<TaskKind, ProviderSpec[]>>;

// Per-kind preferred chain. Tunable without touching call sites.
const CHAINS: ChainMap = {
  // Reasoning / tutoring — prefer stronger model, fall back to fast.
  doubt:      [{ key: "nararouter", model: NARA_REASONING }, { key: "gemini", model: GEMINI_PRO }, { key: "nararouter", model: NARA_FAST }],
  mentor:     [{ key: "nararouter", model: NARA_REASONING }, { key: "gemini", model: GEMINI_PRO }, { key: "nararouter", model: NARA_FAST }],
  explain:    [{ key: "nararouter", model: NARA_REASONING }, { key: "gemini", model: GEMINI_PRO }, { key: "nararouter", model: NARA_FAST }],
  recovery:   [{ key: "nararouter", model: NARA_REASONING }, { key: "gemini", model: GEMINI_PRO }, { key: "nararouter", model: NARA_FAST }],
  recommend:  [{ key: "nararouter", model: NARA_REASONING }, { key: "gemini", model: GEMINI_PRO }, { key: "nararouter", model: NARA_FAST }],
  weakness:   [{ key: "nararouter", model: NARA_REASONING }, { key: "gemini", model: GEMINI_PRO }, { key: "nararouter", model: NARA_FAST }],
  mockAnalysis:[{ key: "nararouter", model: NARA_REASONING }, { key: "gemini", model: GEMINI_PRO }, { key: "nararouter", model: NARA_FAST }],

  // Structured JSON — mock tests, quizzes, planner.
  quiz:       [{ key: "nararouter", model: NARA_FAST }, { key: "gemini", model: GEMINI_FLASH }],
  mock:       [{ key: "nararouter", model: NARA_LONG }, { key: "gemini", model: GEMINI_PRO }, { key: "nararouter", model: NARA_FAST }],
  planner:    [{ key: "nararouter", model: NARA_FAST }, { key: "gemini", model: GEMINI_FLASH }],
  mindmap:    [{ key: "nararouter", model: NARA_FAST }, { key: "gemini", model: GEMINI_FLASH }],
  infographic:[{ key: "nararouter", model: NARA_FAST }, { key: "gemini", model: GEMINI_FLASH }],
  revisionPack:[{ key: "nararouter", model: NARA_FAST }, { key: "gemini", model: GEMINI_FLASH }],

  // Fast, cheap surfaces.
  flashcards: [{ key: "nararouter", model: NARA_FAST }, { key: "gemini", model: GEMINI_FLASH }],
  notes:      [{ key: "nararouter", model: NARA_FAST }, { key: "gemini", model: GEMINI_FLASH }],
  search:     [{ key: "nararouter", model: NARA_FAST }, { key: "gemini", model: GEMINI_FLASH }],
  ramanCard:  [{ key: "nararouter", model: NARA_FAST }, { key: "gemini", model: GEMINI_FLASH }],
};

const DEFAULT_CHAIN: ProviderSpec[] = [
  { key: "nararouter", model: NARA_FAST },
  { key: "gemini", model: GEMINI_FLASH },
];

function envProvider(): ProviderKey | undefined {
  const v = (process.env.AI_PROVIDER || "").toLowerCase();
  if (v === "gemini" || v === "openai" || v === "nararouter") return v;
  return undefined;
}

export function chainFor(kind: string): ProviderSpec[] {
  const base = CHAINS[kind as TaskKind] ?? DEFAULT_CHAIN;
  const forced = envProvider();
  const overrideModel = process.env.AI_DEFAULT_MODEL;

  let chain = base.map((s) => ({ ...s }));
  if (overrideModel) {
    // Only override the model on entries matching the primary key so we
    // don't push Gemini calls onto a NaraRouter model id.
    chain = chain.map((s) => (s.key === "nararouter" ? { ...s, model: overrideModel } : s));
  }
  if (forced) {
    // Ensure forced provider is first.
    const first = chain.find((s) => s.key === forced) ?? { key: forced };
    chain = [first, ...chain.filter((s) => s !== first)];
  }
  // De-dup consecutive identical specs.
  const dedup: ProviderSpec[] = [];
  for (const s of chain) {
    const last = dedup[dedup.length - 1];
    if (!last || last.key !== s.key || last.model !== s.model) dedup.push(s);
  }
  return dedup;
}
