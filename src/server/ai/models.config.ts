// Single source of truth for AI model routing.
//
// Business logic NEVER references a raw model id. It requests a capability
// (or a task kind, which maps to a capability), and this file resolves the
// ordered provider/model chain.
//
// Switching the primary model — including to a future DeepSeek, Mistral,
// Claude, or GLM release — is a one-line edit inside PRIMARY_BY_CAPABILITY
// or the capability chain arrays below. No other file needs to change.

import type { ProviderKey, ProviderSpec, TaskKind } from "./resilience.server";

// -- Catalog ids (Lovable AI Gateway) ---------------------------------------
// Every id here MUST be an exact vendor/model string from the Lovable AI
// catalog. Adding a new provider (DeepSeek, Mistral, Claude) means adding
// the catalog id here and referencing it by name below.
export const MODEL = {
  geminiFlashPreview: "google/gemini-3-flash-preview",
  geminiProPreview:   "google/gemini-3.1-pro-preview",
  geminiFlash25:      "google/gemini-2.5-flash",
  gpt5Mini:           "openai/gpt-5-mini",
  gpt5Nano:           "openai/gpt-5-nano",
} as const;

// -- Capabilities -----------------------------------------------------------
export type Capability =
  | "reasoning"        // tutor, mentor, explanations, recovery plans
  | "fast"             // notes, flashcards, quick prompts
  | "structured"       // JSON outputs — quiz, mock, planner
  | "long_context"     // mock tests, revision packs, large inputs
  | "vision"           // multimodal image/PDF inputs
  | "svg";             // diagram / SVG generation

// -- Fallback chains --------------------------------------------------------
// Ordered: index 0 is preferred, later entries are failover targets used by
// the resilience engine when a provider trips its circuit or errors out.
//
// The whole chain flows through the `gateway` provider so the resilience
// layer treats every hop uniformly. Legacy providers (nararouter/gemini
// native/openai native) remain available via env overrides.

const CHAIN_REASONING: ProviderSpec[] = [
  { key: "gateway", model: MODEL.geminiFlashPreview },
  { key: "gateway", model: MODEL.geminiProPreview },
  { key: "gateway", model: MODEL.geminiFlash25 },
  { key: "gateway", model: MODEL.gpt5Mini },
  { key: "gateway", model: MODEL.gpt5Nano },
];

const CHAIN_FAST: ProviderSpec[] = [
  { key: "gateway", model: MODEL.geminiFlashPreview },
  { key: "gateway", model: MODEL.geminiFlash25 },
  { key: "gateway", model: MODEL.gpt5Mini },
  { key: "gateway", model: MODEL.gpt5Nano },
];

const CHAIN_STRUCTURED: ProviderSpec[] = [
  { key: "gateway", model: MODEL.geminiFlashPreview },
  { key: "gateway", model: MODEL.geminiFlash25 },
  { key: "gateway", model: MODEL.gpt5Mini },
  { key: "gateway", model: MODEL.gpt5Nano },
];

const CHAIN_LONG_CONTEXT: ProviderSpec[] = [
  { key: "gateway", model: MODEL.geminiProPreview },
  { key: "gateway", model: MODEL.geminiFlashPreview },
  { key: "gateway", model: MODEL.geminiFlash25 },
  { key: "gateway", model: MODEL.gpt5Mini },
];

const CHAIN_VISION: ProviderSpec[] = [
  { key: "gateway", model: MODEL.geminiProPreview },
  { key: "gateway", model: MODEL.geminiFlashPreview },
  { key: "gateway", model: MODEL.geminiFlash25 },
];

const CHAIN_SVG: ProviderSpec[] = [
  { key: "gateway", model: MODEL.geminiProPreview },
  { key: "gateway", model: MODEL.geminiFlashPreview },
  { key: "gateway", model: MODEL.gpt5Mini },
];

export const CAPABILITY_CHAINS: Record<Capability, ProviderSpec[]> = {
  reasoning:    CHAIN_REASONING,
  fast:         CHAIN_FAST,
  structured:   CHAIN_STRUCTURED,
  long_context: CHAIN_LONG_CONTEXT,
  vision:       CHAIN_VISION,
  svg:          CHAIN_SVG,
};

// -- Task-kind → capability mapping ----------------------------------------
// Product features register here. To retarget a feature, change one line.
export const KIND_TO_CAPABILITY: Partial<Record<TaskKind, Capability>> = {
  // Reasoning surfaces
  doubt:        "reasoning",
  mentor:       "reasoning",
  explain:      "reasoning",
  recovery:     "reasoning",
  recommend:    "reasoning",
  weakness:     "reasoning",
  mockAnalysis: "reasoning",

  // Structured outputs
  quiz:         "structured",
  planner:      "structured",
  mindmap:      "structured",
  infographic:  "svg",
  revisionPack: "structured",

  // Long-context
  mock:         "long_context",

  // Fast, cheap surfaces
  flashcards:   "fast",
  notes:        "fast",
  search:       "fast",
  ramanCard:    "fast",
  missionCoach: "fast",
};

export const DEFAULT_CAPABILITY: Capability = "fast";
export const DEFAULT_CHAIN: ProviderSpec[] = CAPABILITY_CHAINS[DEFAULT_CAPABILITY];

// -- Env overrides (unchanged contract) ------------------------------------
export function envForcedProvider(): ProviderKey | undefined {
  const v = (process.env.AI_PROVIDER || "").toLowerCase();
  if (v === "gateway" || v === "gemini" || v === "openai" || v === "nararouter" || v === "tokenrouter") return v;
  return undefined;
}

export function envOverrideModel(): string | undefined {
  return process.env.AI_DEFAULT_MODEL || undefined;
}

// -- Public resolvers ------------------------------------------------------
export function chainForCapability(cap: Capability): ProviderSpec[] {
  return CAPABILITY_CHAINS[cap] ?? DEFAULT_CHAIN;
}

export function capabilityForKind(kind: string): Capability {
  return KIND_TO_CAPABILITY[kind as TaskKind] ?? DEFAULT_CAPABILITY;
}
