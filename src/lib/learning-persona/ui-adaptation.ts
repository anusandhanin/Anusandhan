/**
 * Adaptive UI layer — gently prioritizes existing surfaces. Never moves
 * navigation, never removes features. Consumers ask which items should
 * be emphasized and reorder their existing lists accordingly.
 */

import { getPersonaSnapshot } from "./snapshot";

export type SurfaceId = "home" | "classroom" | "exam-hub" | "raman" | "reader" | "planner" | "search";

export interface EmphasisRequest {
  user_id: string;
  surface: SurfaceId;
  items: string[];   // stable ids: e.g. "notes", "flashcards", "mock", "revision", "raman"
}

export interface EmphasisResult {
  ordered: string[];
  primary?: string;
  boosts: Record<string, number>;   // -1..+1
  rationale: string[];
}

const BASE_BOOSTS: Record<SurfaceId, Record<string, number>> = {
  home:       { "resume": 0.3, "daily-mission": 0.2 },
  classroom:  {},
  "exam-hub": { "mock": 0.2, "syllabus": 0.15 },
  raman:      {},
  reader:     { "summary": 0.15 },
  planner:    {},
  search:     {},
};

export function adaptSurface(req: EmphasisRequest): EmphasisResult {
  const snap = getPersonaSnapshot(req.user_id);
  const boosts: Record<string, number> = { ...(BASE_BOOSTS[req.surface] ?? {}) };
  const rationale: string[] = [];

  if (snap.disabled) {
    return { ordered: req.items.slice(), boosts, rationale: ["Personalization is disabled."] };
  }

  const r = snap.recommended;
  const bump = (id: string, delta: number, why: string) => {
    if (!req.items.includes(id)) return;
    boosts[id] = (boosts[id] ?? 0) + delta;
    rationale.push(why);
  };

  if (r.surfaceReading) bump("notes", 0.25, "Reads a lot — Notes prioritized.");
  if (r.surfaceReading) bump("reader", 0.2, "Reader prioritized for reading-first learners.");
  if (r.surfaceRevision) bump("revision", 0.3, "Reviews frequently — Revision prioritized.");
  if (r.surfaceRevision) bump("flashcards", 0.25, "Flashcards support review preference.");
  if (r.surfacePractice) bump("quizzes", 0.25, "Practice-first learner — Quizzes prioritized.");
  if (r.surfacePractice) bump("mock", 0.2, "Practice-first bias promotes Mock Tests.");
  if (r.surfaceMock) bump("mock", 0.3, "Assessment readiness high — Mock promoted.");
  if (r.reinforcementBoost > 0.5) bump("flashcards", 0.15, "Concept reinforcement need elevated.");
  if (r.reinforcementBoost > 0.5) bump("whiteboard", 0.1, "Reinforcement need — Whiteboard promoted.");

  if (req.surface === "raman") {
    if (r.explanationDepth === "deep") bump("explain", 0.2, "Prefers deep explanations.");
    if (r.explanationDepth === "brief") bump("summarize", 0.2, "Prefers brief explanations.");
  }

  if (req.surface === "planner") {
    if (r.sessionMinutes >= 60) bump("deep-session", 0.25, "Study rhythm suggests deep sessions.");
    else if (r.sessionMinutes <= 25) bump("micro-session", 0.25, "Study rhythm suggests short sessions.");
  }

  const ordered = req.items.slice().sort((a, b) => (boosts[b] ?? 0) - (boosts[a] ?? 0));
  return { ordered, primary: ordered[0], boosts, rationale };
}
