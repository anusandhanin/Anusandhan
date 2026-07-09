/**
 * Experience Router — intent detection + capability routing.
 *
 * Deterministic keyword/heuristic router with an injection hook so a
 * downstream LLM classifier can be swapped in without changing the
 * consumer surface. Reuses the CapabilityRegistry; never invokes agents.
 */

import type { CapabilityId } from "./experience-capabilities";
import type { ExperienceContext } from "./experience-context";

export type StudentIntent =
  | "explain-concept" | "generate-notes" | "create-flashcards"
  | "build-mock" | "plan-revision" | "check-readiness"
  | "recommend-resources" | "generate-quiz" | "summarize-chapter"
  | "find-weakness" | "create-study-plan" | "answer-doubt"
  | "next-best-action" | "small-talk";

export type IntentSignal = {
  intent: StudentIntent;
  confidence: number;             // 0..1
  keywords: string[];
  suggested_capabilities: CapabilityId[];
};

const RULES: Array<{
  intent: StudentIntent;
  patterns: RegExp[];
  capabilities: CapabilityId[];
}> = [
  { intent: "explain-concept",      patterns: [/explain|what is|how does|why|meaning of|derive/i],
    capabilities: ["content-generator", "knowledge-graph", "reader-grounding"] },
  { intent: "generate-notes",       patterns: [/notes?|summary|summarize|jot|compile/i],
    capabilities: ["content-generator", "notes", "reader-grounding"] },
  { intent: "summarize-chapter",    patterns: [/summari[sz]e (?:the )?chapter|one[- ]?pager|tl;dr/i],
    capabilities: ["content-generator", "reader-grounding", "knowledge-graph"] },
  { intent: "create-flashcards",    patterns: [/flash ?cards?|cards? for|mnemonic/i],
    capabilities: ["flashcards", "content-generator", "knowledge-graph"] },
  { intent: "build-mock",           patterns: [/mock|full[- ]?test|paper|blueprint/i],
    capabilities: ["mock-architect", "pyq-intelligence", "exam-architect", "knowledge-graph"] },
  { intent: "generate-quiz",        patterns: [/quiz|practice questions?|questions? on|drill/i],
    capabilities: ["practice", "content-generator", "reader-grounding"] },
  { intent: "plan-revision",        patterns: [/revis(e|ion)|review plan|recap/i],
    capabilities: ["revision", "spaced-repetition", "flashcards", "knowledge-graph"] },
  { intent: "check-readiness",      patterns: [/am i ready|readiness|score|track|how am i doing/i],
    capabilities: ["analytics-readiness", "knowledge-graph", "exam-architect"] },
  { intent: "recommend-resources",  patterns: [/recommend|resources?|links?|book|video/i],
    capabilities: ["knowledge-graph", "content-generator", "learning-intelligence"] },
  { intent: "find-weakness",        patterns: [/weak|struggle|weakness|gaps?|blind spot/i],
    capabilities: ["analytics-readiness", "learning-intelligence", "knowledge-graph"] },
  { intent: "create-study-plan",    patterns: [/study plan|schedule|today.*plan|what should i study/i],
    capabilities: ["daily-mission", "learning-intelligence", "study-session", "knowledge-graph"] },
  { intent: "next-best-action",     patterns: [/what next|next action|what should i do/i],
    capabilities: ["learning-intelligence", "daily-mission", "study-session"] },
  { intent: "answer-doubt",         patterns: [/doubt|help me|stuck|clarify|confused/i],
    capabilities: ["content-generator", "reader-grounding", "knowledge-graph"] },
];

export type IntentClassifier = (input: {
  query: string; context: ExperienceContext;
}) => Promise<IntentSignal> | IntentSignal;

let classifier: IntentClassifier | null = null;

export function configureIntentClassifier(fn: IntentClassifier | null): void {
  classifier = fn;
}

function surfaceCapability(surface: ExperienceContext["surface"]): CapabilityId[] {
  switch (surface) {
    case "reader":        return ["reader-grounding"];
    case "notes":         return ["notes"];
    case "flashcards":    return ["flashcards"];
    case "practice":      return ["practice"];
    case "revision":      return ["revision"];
    case "study-session": return ["study-session"];
    case "exam-hub":      return ["exam-architect"];
    case "home":          return ["daily-mission", "learning-intelligence"];
    default:              return [];
  }
}

function heuristicDetect(query: string, context: ExperienceContext): IntentSignal {
  const matches = RULES.filter((r) => r.patterns.some((p) => p.test(query)));
  const top = matches[0];
  const surfaceCaps = surfaceCapability(context.surface);
  if (!top) {
    return {
      intent: query.trim().length < 3 ? "small-talk" : "answer-doubt",
      confidence: 0.35,
      keywords: [],
      suggested_capabilities: Array.from(new Set(["content-generator", ...surfaceCaps])),
    };
  }
  return {
    intent: top.intent,
    confidence: Math.min(1, 0.5 + matches.length * 0.15),
    keywords: query.toLowerCase().split(/\W+/).filter(Boolean).slice(0, 6),
    suggested_capabilities: Array.from(new Set([...top.capabilities, ...surfaceCaps])),
  };
}

export async function detectIntent(input: {
  query: string; context: ExperienceContext;
}): Promise<IntentSignal> {
  if (classifier) {
    try { return await classifier(input); } catch { /* fall through */ }
  }
  return heuristicDetect(input.query, input.context);
}
