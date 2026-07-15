/**
 * Learning Graph — concept-scoped projection of every learning signal.
 *
 * Additive intelligence layer. Sits on top of the existing Learning Bus,
 * SessionController, and Retention/Mistake engines. Owns NO UI, NO
 * duplicate LearningItems, NO persistence of its own — it derives a
 * concept-centric projection from bus events and exposes read-only
 * selectors that any surface (Reader, Flashcards, Quiz, Revision,
 * Mission, Mock, Raman, Universal Continue, Concept Journey) can query.
 *
 * The concept id is the shared identity — every LearningItem already
 * carries `conceptId`, every SessionAnswer carries `conceptKey`. This
 * module never invents new ids.
 *
 * Design goals
 *  - Additive: no schema, no new persistence, no feature coupling.
 *  - Loosely coupled: features publish to Learning Bus; graph subscribes.
 *  - Incremental: O(1) update per event, memoized concept projections.
 *  - Type-safe: strict interfaces, no `any`.
 */
import { subscribe, publish, type LearningEvent } from "@/lib/session/learning-bus";
import type { SessionAnswer } from "@/lib/session/types";
import type { LearningItem } from "@/lib/session/learning-item";

// ------------------------------------------------------------------
// Types
// ------------------------------------------------------------------

export type LearningSurface =
  | "quiz"
  | "flashcards"
  | "reader"
  | "pyq"
  | "mock"
  | "revision"
  | "mission"
  | "test-studio"
  | "chapter";

export type ConceptStrength = "unknown" | "weak" | "shaky" | "steady" | "strong" | "mastered";

export interface ConceptNode {
  conceptId: string;
  strength: ConceptStrength;
  /** 0..1 — rolling accuracy across every surface. */
  accuracy: number;
  /** 0..1 — most recent retention estimate. */
  retention: number;
  attempts: number;
  correct: number;
  mistakes: number;
  lastConfidence?: "guess" | "some" | "high";
  /** Surfaces where this concept has appeared. */
  surfaces: Set<LearningSurface>;
  /** Latest ISO timestamp any surface touched this concept. */
  lastSeenAt: number;
  /** Suggested next surface, populated by unified recommendation engine. */
  suggestedNext?: LearningSurface;
}

export interface ConceptEdge {
  from: string;
  to: string;
  /** Co-occurrence weight — how often the two concepts appear together. */
  weight: number;
}

export interface GraphSnapshot {
  concepts: ConceptNode[];
  edges: ConceptEdge[];
  weakConcepts: ConceptNode[];
  strongConcepts: ConceptNode[];
  updatedAt: number;
}

// ------------------------------------------------------------------
// Internal state (in-memory, singleton per tab)
// ------------------------------------------------------------------

const nodes = new Map<string, ConceptNode>();
const edges = new Map<string, ConceptEdge>();
const listeners = new Set<(snap: GraphSnapshot) => void>();

function edgeKey(a: string, b: string): string {
  return a < b ? `${a}→${b}` : `${b}→${a}`;
}

function strengthFor(accuracy: number, attempts: number): ConceptStrength {
  if (attempts === 0) return "unknown";
  if (attempts < 2) return accuracy >= 0.5 ? "shaky" : "weak";
  if (accuracy >= 0.9 && attempts >= 5) return "mastered";
  if (accuracy >= 0.75) return "strong";
  if (accuracy >= 0.55) return "steady";
  if (accuracy >= 0.35) return "shaky";
  return "weak";
}

function upsert(conceptId: string, surface: LearningSurface): ConceptNode {
  const existing = nodes.get(conceptId);
  if (existing) {
    existing.surfaces.add(surface);
    existing.lastSeenAt = Date.now();
    return existing;
  }
  const node: ConceptNode = {
    conceptId,
    strength: "unknown",
    accuracy: 0,
    retention: 0,
    attempts: 0,
    correct: 0,
    mistakes: 0,
    surfaces: new Set([surface]),
    lastSeenAt: Date.now(),
  };
  nodes.set(conceptId, node);
  return node;
}

function notify(): void {
  const snap = getSnapshot();
  for (const fn of listeners) {
    try { fn(snap); } catch { /* isolate */ }
  }
}

// ------------------------------------------------------------------
// Public API — writes
// ------------------------------------------------------------------

/** Record a single answer against the graph. Idempotent-friendly. */
export function recordAnswer(surface: LearningSurface, answer: SessionAnswer): void {
  const conceptId = answer.conceptKey || "general";
  const node = upsert(conceptId, surface);
  node.attempts += 1;
  if (answer.correct) node.correct += 1;
  else node.mistakes += 1;
  node.accuracy = node.correct / node.attempts;
  node.lastConfidence = answer.confidence;
  node.strength = strengthFor(node.accuracy, node.attempts);
  publish("weak_concept_detected", { conceptId, strength: node.strength, surface });
  notify();
}

/** Record retention estimate for a concept (0..1). */
export function recordRetention(conceptId: string, retention: number, surface: LearningSurface): void {
  const node = upsert(conceptId, surface);
  node.retention = Math.max(0, Math.min(1, retention));
  notify();
}

/** Register a co-occurrence edge (e.g. two concepts appearing in one session). */
export function linkConcepts(a: string, b: string): void {
  if (!a || !b || a === b) return;
  const key = edgeKey(a, b);
  const e = edges.get(key);
  if (e) e.weight += 1;
  else edges.set(key, { from: a < b ? a : b, to: a < b ? b : a, weight: 1 });
}

/** Bulk-index a set of LearningItems (co-occurrence + surface tag). */
export function indexItems(surface: LearningSurface, items: ReadonlyArray<LearningItem>): void {
  const concepts = items
    .map((i) => i.conceptId)
    .filter((c): c is string => !!c);
  for (const c of concepts) upsert(c, surface);
  for (let i = 0; i < concepts.length; i++) {
    for (let j = i + 1; j < concepts.length; j++) {
      linkConcepts(concepts[i]!, concepts[j]!);
    }
  }
  notify();
}

/** Test-only reset. Not part of the public feature surface. */
export function _resetGraph(): void {
  nodes.clear();
  edges.clear();
  listeners.clear();
}

// ------------------------------------------------------------------
// Public API — reads / selectors
// ------------------------------------------------------------------

export function getSnapshot(): GraphSnapshot {
  const concepts = Array.from(nodes.values()).sort((a, b) => b.lastSeenAt - a.lastSeenAt);
  const weak = concepts.filter((n) => n.strength === "weak" || n.strength === "shaky");
  const strong = concepts.filter((n) => n.strength === "strong" || n.strength === "mastered");
  return {
    concepts,
    edges: Array.from(edges.values()),
    weakConcepts: weak,
    strongConcepts: strong,
    updatedAt: Date.now(),
  };
}

export function getConcept(conceptId: string): ConceptNode | undefined {
  return nodes.get(conceptId);
}

export function relatedConcepts(conceptId: string, limit = 5): ConceptNode[] {
  const related: Array<{ id: string; weight: number }> = [];
  for (const e of edges.values()) {
    if (e.from === conceptId) related.push({ id: e.to, weight: e.weight });
    else if (e.to === conceptId) related.push({ id: e.from, weight: e.weight });
  }
  related.sort((a, b) => b.weight - a.weight);
  return related.slice(0, limit)
    .map((r) => nodes.get(r.id))
    .filter((n): n is ConceptNode => !!n);
}

export function subscribeGraph(fn: (snap: GraphSnapshot) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// ------------------------------------------------------------------
// Unified recommendation — cross-feature next action
// ------------------------------------------------------------------

export interface GraphRecommendation {
  conceptId: string;
  surface: LearningSurface;
  reason: string;
}

const SURFACE_FOR_STRENGTH: Record<ConceptStrength, LearningSurface> = {
  unknown: "reader",
  weak: "reader",
  shaky: "flashcards",
  steady: "quiz",
  strong: "pyq",
  mastered: "mock",
};

/**
 * Pure recommendation over the current graph state. Prioritises weak
 * concepts (recovery), then shaky (reinforcement), then steady
 * (advancement). Never recommends based on the calling feature alone.
 */
export function recommend(limit = 3): GraphRecommendation[] {
  const snap = getSnapshot();
  const ordered = snap.concepts.slice().sort((a, b) => {
    const rank: Record<ConceptStrength, number> = {
      weak: 0, shaky: 1, steady: 2, strong: 3, mastered: 4, unknown: 5,
    };
    const dr = rank[a.strength] - rank[b.strength];
    if (dr !== 0) return dr;
    return b.lastSeenAt - a.lastSeenAt;
  });
  return ordered.slice(0, limit).map((n) => ({
    conceptId: n.conceptId,
    surface: n.suggestedNext ?? SURFACE_FOR_STRENGTH[n.strength],
    reason: reasonFor(n),
  }));
}

function reasonFor(n: ConceptNode): string {
  switch (n.strength) {
    case "weak":     return "Recent attempts show a foundational gap — start by re-reading.";
    case "shaky":    return "Recall is inconsistent — quick flashcard pass will consolidate it.";
    case "steady":   return "Understanding is forming — a short quiz will lock it in.";
    case "strong":   return "Strong on theory — try applied PYQs.";
    case "mastered": return "Mastered — stress-test under mock conditions.";
    case "unknown":  return "Not seen yet — begin with the reader.";
  }
}

// ------------------------------------------------------------------
// Bus wiring — subscribe once at module load, but keep it side-effect
// contained. Any feature can publish; the graph updates automatically.
// ------------------------------------------------------------------

subscribe("session_completed", (e: LearningEvent) => {
  const payload = e.payload as { surface?: LearningSurface; answers?: SessionAnswer[] } | undefined;
  if (!payload?.answers) return;
  const surface = payload.surface ?? "quiz";
  const ids = new Set<string>();
  for (const a of payload.answers) {
    recordAnswer(surface, a);
    if (a.conceptKey) ids.add(a.conceptKey);
  }
  const arr = Array.from(ids);
  for (let i = 0; i < arr.length; i++)
    for (let j = i + 1; j < arr.length; j++) linkConcepts(arr[i]!, arr[j]!);
});

subscribe("concept_mastered", (e: LearningEvent) => {
  const p = e.payload as { conceptId?: string } | undefined;
  if (!p?.conceptId) return;
  const node = upsert(p.conceptId, "quiz");
  node.strength = "mastered";
  notify();
});
