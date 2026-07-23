/**
 * Raman Mentor — Shared Surface Adapters.
 *
 * A single, reusable façade that every learning surface (Reader, Notes,
 * Flashcards, Quiz, Mock Tests, Study Planner, Learning Dashboard)
 * consumes to plug into the mentor intelligence layer without
 * duplicating logic and without making additional AI requests.
 *
 * All helpers are pure, deterministic, and derive from the existing
 * modules:
 *   • knowledge-profile      — mastery, confidence, weak concepts, style
 *   • semantic-memory        — recent learning moments
 *   • misconceptions         — previously corrected wrong beliefs
 *   • teaching-style         — adaptive explanation progression
 *   • mentor-insights        — long-term pattern narrative
 *   • cross-feature          — normalized surface snapshot
 *   • recommendations        — ranked next-best actions
 *   • reasoning-engine       — composed mental-model + system fragment
 *   • session-intelligence   — unified session ingestion
 *
 * Surfaces MUST route through these helpers instead of importing the
 * underlying modules ad-hoc, so Raman feels like one mentor everywhere.
 */

import {
  conceptKey,
  getConcept,
  listWeakConcepts,
  loadProfile,
  topStyles,
  type ConceptRecord,
  type ExplanationStyle,
} from "./knowledge-profile";
import { relevantMisconceptions, repeatedMisconceptions } from "./misconceptions";
import { listSemantic } from "./semantic-memory";
import { nextTeachingStyle, styleDirective } from "./teaching-style";
import { detectInsights, insightsNarrative } from "./mentor-insights";
import { rankRecommendations, type Recommendation } from "./recommendations";
import { buildReasoningContext, type ReasoningContext, type ReasoningInputs } from "./reasoning-engine";
import { ingestSession, type SessionEvent, type SessionResult } from "./session-intelligence";
import type { SurfaceKind } from "./cross-feature";
import type { UniversalContext } from "@/lib/raman-everywhere/context-bus";

// ---------- Reasoning helpers ----------

export type SurfaceReasoningInput = ReasoningInputs & { surfaceHint?: SurfaceKind };

/** One-line entry point every surface should use to build reasoning. */
export function reasoningFor(
  _surface: SurfaceKind,
  input: SurfaceReasoningInput = {},
): ReasoningContext {
  return buildReasoningContext(input);
}

/** System-prompt fragment ready to append to any AI call's system message. */
export function mentorSystemFragment(input: SurfaceReasoningInput = {}): string {
  return buildReasoningContext(input).systemFragment;
}

// ---------- Style helpers ----------

export function preferredExplanationStyle(concept?: string): {
  style: ExplanationStyle;
  directive: string;
  preferred: ExplanationStyle[];
  attempt: number;
} {
  const advice = nextTeachingStyle(concept);
  return {
    style: advice.style,
    directive: styleDirective(concept),
    preferred: topStyles(3),
    attempt: advice.attempt,
  };
}

// ---------- Weak / misconception sets ----------

function norm(s: string): string {
  return s.trim().toLowerCase();
}

/** Lowercase title set of concepts the mentor considers weak. */
export function weakConceptTitles(limit = 20): Set<string> {
  return new Set(listWeakConcepts(limit).map((c) => norm(c.title)));
}

/** Lowercase title set of concepts tied to unresolved / repeated misconceptions. */
export function misconceptionConceptTitles(): Set<string> {
  const out = new Set<string>();
  for (const m of repeatedMisconceptions(1)) {
    const parts = m.conceptId?.split("::") ?? [];
    const title = parts[parts.length - 1];
    if (title) out.add(norm(title));
  }
  // Recent semantic misconception summaries too.
  for (const s of listSemantic({ kind: "misconception" }).slice(0, 20)) {
    if (s.concept) out.add(norm(s.concept));
  }
  return out;
}

/**
 * Generic priority reorder: mentor-flagged concepts (weak first, then
 * misconception) move to the front while preserving relative order for
 * everything else. Stable and pure.
 */
export function applyMentorPriority<T>(items: T[], getTitles: (item: T) => string[]): T[] {
  const weak = weakConceptTitles();
  const mis = misconceptionConceptTitles();
  const scored = items.map((item, idx) => {
    const titles = getTitles(item).map(norm);
    const isWeak = titles.some((t) => weak.has(t));
    const isMis = titles.some((t) => mis.has(t));
    const rank = isMis ? 0 : isWeak ? 1 : 2;
    return { item, rank, idx };
  });
  scored.sort((a, b) => a.rank - b.rank || a.idx - b.idx);
  return scored.map((s) => s.item);
}

// ---------- Difficulty / confidence helpers ----------

export type MentorDifficulty = "easy" | "medium" | "hard";

/** Adaptive difficulty from mentor mastery + confidence for a concept title. */
export function mentorDifficultyForConcept(title: string, subject?: string): MentorDifficulty {
  const c = getConcept(title, subject);
  if (!c) return "medium";
  if (c.mastery >= 0.75 && c.confidence === "high") return "easy";
  if (c.mastery < 0.4 || c.confidence === "low") return "hard";
  return "medium";
}

// ---------- Wrong-answer explanation helpers ----------

export type WrongAnswerContext = {
  question: string;
  concept?: string;
  subject?: string;
  chosen?: string;
  correct?: string;
};

/**
 * Returns a short reference sentence when the wrong answer overlaps a
 * previously tracked misconception. Empty string if nothing relevant.
 */
export function misconceptionReferenceFor(input: WrongAnswerContext): string {
  const query = [input.question, input.chosen].filter(Boolean).join(" ");
  const hits = relevantMisconceptions(query, input.concept, input.subject);
  if (!hits.length) return "";
  const m = hits[0];
  return `Last time you thought "${m.belief}" — remember, ${m.correction}.`;
}

/**
 * Compose the explanation instructions for a quiz/mock wrong answer:
 * teaching-style directive + optional misconception reference.
 */
export function explanationDirectiveForWrongAnswer(input: WrongAnswerContext): {
  directive: string;
  misconception: string;
  style: ExplanationStyle;
} {
  const style = preferredExplanationStyle(input.concept);
  return {
    directive: style.directive,
    misconception: misconceptionReferenceFor(input),
    style: style.style,
  };
}

// ---------- Mock review priority ----------

export type MockMistake = {
  question_id: string;
  concept?: string;
  subject?: string;
  chapter?: string;
  weight?: number; // e.g. marks
};

/**
 * Order mock mistakes by mentor impact:
 *   1. Concepts flagged as misconception
 *   2. Weak concepts
 *   3. Higher marks / weight
 *   4. Original order
 */
export function mentorReviewPriority<T extends MockMistake>(mistakes: T[]): T[] {
  const weak = weakConceptTitles();
  const mis = misconceptionConceptTitles();
  return [...mistakes]
    .map((m, idx) => {
      const t = m.concept ? norm(m.concept) : "";
      const rank = t && mis.has(t) ? 0 : t && weak.has(t) ? 1 : 2;
      return { m, rank, w: m.weight ?? 0, idx };
    })
    .sort((a, b) => a.rank - b.rank || b.w - a.w || a.idx - b.idx)
    .map((s) => s.m);
}

/** Long-term mentor narrative for mock feedback / dashboard. */
export function mentorLongitudinalNarrative(limit = 3): string {
  return insightsNarrative(limit);
}

// ---------- Planner / dashboard ----------

export type PlannerItem = {
  id: string;
  title: string;
  subject?: string;
  chapter?: string;
  action: Recommendation["action"];
  estimateMin: number;
  score: number;
  reasons: string[];
};

function toPlannerItems(recs: Recommendation[]): PlannerItem[] {
  return recs.map((r) => ({
    id: r.id,
    title: r.title,
    subject: r.subject,
    chapter: r.chapter,
    action: r.action,
    estimateMin: r.estimateMin,
    score: r.score,
    reasons: r.reasons,
  }));
}

/** Ranked plan for a time budget. Replaces per-surface heuristics. */
export function mentorPlan(timeAvailableMin?: number): PlannerItem[] {
  return toPlannerItems(rankRecommendations({ timeAvailableMin }));
}

/** Today's Focus for the Learning Dashboard. */
export function mentorTodaysFocus(timeAvailableMin?: number, limit = 3): PlannerItem[] {
  return mentorPlan(timeAvailableMin).slice(0, limit);
}

/** Mentor insights bundle for dashboards. */
export function mentorInsightsBundle(limit = 5) {
  return {
    insights: detectInsights().slice(0, limit),
    narrative: insightsNarrative(limit),
  };
}

// ---------- Notes generation helpers ----------

/**
 * Bundle every hint an AI note generator needs to adapt to the student
 * without making an extra reasoning call.
 */
export function notesGenerationHints(input: { concept?: string; subject?: string } = {}) {
  const style = preferredExplanationStyle(input.concept);
  const weak = listWeakConcepts(6).map((c) => c.title);
  const misc = relevantMisconceptions("", input.concept, input.subject).map((m) => ({
    belief: m.belief,
    correction: m.correction,
  }));
  const length = loadProfile().style.preferredLength;
  return { style: style.style, directive: style.directive, weak, misconceptions: misc, length };
}

// ---------- Reader helpers ----------

/**
 * Mentor context for Reader explanations. Callers append `systemFragment`
 * to any prompt they build.
 */
export function readerReasoning(input: SurfaceReasoningInput = {}): ReasoningContext {
  return reasoningFor("reader", input);
}

// ---------- Session ingestion passthrough ----------

/**
 * Uniform entry point for every surface after a study activity.
 * Wraps `ingestSession` so surfaces never import the underlying module
 * directly — keeps the mentor's memory in a single funnel.
 */
export function ingestSurfaceSession(
  surface: SurfaceKind,
  event: SessionEvent,
  _ctx?: UniversalContext | null,
): SessionResult {
  return ingestSession(event);
}

// ---------- Concept lookup shortcut ----------

export function mentorConcept(title: string, subject?: string): ConceptRecord | null {
  return getConcept(title, subject);
}

export function mentorConceptKey(title: string, subject?: string): string {
  return conceptKey(title, subject);
}
