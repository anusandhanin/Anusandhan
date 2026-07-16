/**
 * Intelligent Recommendations — with rationale (RC1 Experience).
 *
 * Every recommendation carries a short human sentence answering
 * "Why am I seeing this?" so the platform never feels random.
 * Pure ranking over lightweight signals; UI decides how many to show.
 */

export type RecommendationKind =
  | "weak-concept" | "due-revision" | "recent-mistake" | "mock-followup"
  | "low-retention" | "quick-win" | "confidence-boost";

export interface RecommendationSignal {
  concept_id: string;
  concept_name: string;
  weakness?: number;          // 0..1
  due_at?: string;            // ISO
  last_mistake_at?: string;   // ISO
  retention?: number;         // 0..1
  recent_mock_delta?: number; // percentage points; negative = declined
  estimated_minutes?: number;
  confidence?: number;        // 0..1 (learner-reported)
}

export interface Recommendation {
  id: string;
  kind: RecommendationKind;
  title: string;
  rationale: string;
  suggested_module: "reader" | "quiz" | "flashcards" | "raman" | "mock" | "revision";
  score: number;
  estimated_minutes?: number;
  concept_id: string;
}

export interface RecommenderContext {
  /** Minutes the learner is willing to spend right now. */
  time_budget_minutes?: number;
}

function fmtDueIn(iso: string): string {
  const dt = new Date(iso).getTime() - Date.now();
  if (dt <= 0) return "due now";
  const h = Math.round(dt / 3_600_000);
  if (h < 24) return `due in ${h}h`;
  return `due in ${Math.round(h / 24)}d`;
}

export function generateRecommendations(
  signals: RecommendationSignal[],
  ctx: RecommenderContext = {},
): Recommendation[] {
  const now = Date.now();
  const recs: Recommendation[] = [];

  for (const s of signals) {
    // Due revision
    if (s.due_at && new Date(s.due_at).getTime() <= now + 24 * 3_600_000) {
      recs.push({
        id: `rev:${s.concept_id}`, kind: "due-revision",
        title: `Revise ${s.concept_name}`,
        rationale: `Spaced-repetition item ${fmtDueIn(s.due_at)}.`,
        suggested_module: "revision",
        score: 5,
        estimated_minutes: s.estimated_minutes ?? 5,
        concept_id: s.concept_id,
      });
    }
    // Weak concept
    if ((s.weakness ?? 0) >= 0.6) {
      recs.push({
        id: `weak:${s.concept_id}`, kind: "weak-concept",
        title: `Strengthen ${s.concept_name}`,
        rationale: `Your accuracy on this concept is ${Math.round((1 - (s.weakness ?? 0)) * 100)}% — a short practice session will help.`,
        suggested_module: "quiz",
        score: 4 + (s.weakness ?? 0),
        estimated_minutes: s.estimated_minutes ?? 8,
        concept_id: s.concept_id,
      });
    }
    // Recent mistake
    if (s.last_mistake_at && Date.now() - new Date(s.last_mistake_at).getTime() < 3 * 86_400_000) {
      recs.push({
        id: `mistake:${s.concept_id}`, kind: "recent-mistake",
        title: `Rework a recent mistake in ${s.concept_name}`,
        rationale: "You slipped on this recently — revisiting it while it's fresh sticks best.",
        suggested_module: "quiz",
        score: 4,
        estimated_minutes: 5,
        concept_id: s.concept_id,
      });
    }
    // Retention drop
    if ((s.retention ?? 1) < 0.5) {
      recs.push({
        id: `ret:${s.concept_id}`, kind: "low-retention",
        title: `Refresh ${s.concept_name}`,
        rationale: `Retention has dropped to ${Math.round((s.retention ?? 0) * 100)}% — a flashcard pass will bring it back.`,
        suggested_module: "flashcards",
        score: 3.5,
        estimated_minutes: 6,
        concept_id: s.concept_id,
      });
    }
    // Mock follow-up
    if (typeof s.recent_mock_delta === "number" && s.recent_mock_delta < -5) {
      recs.push({
        id: `mock:${s.concept_id}`, kind: "mock-followup",
        title: `Follow up on ${s.concept_name}`,
        rationale: `Your last mock dropped by ${Math.abs(s.recent_mock_delta)} points here — a focused review will recover ground.`,
        suggested_module: "reader",
        score: 3.5,
        estimated_minutes: 10,
        concept_id: s.concept_id,
      });
    }
    // Confidence boost — occasionally include a strength
    if ((s.confidence ?? 0) < 0.4 && (s.retention ?? 0) > 0.7) {
      recs.push({
        id: `boost:${s.concept_id}`, kind: "confidence-boost",
        title: `Warm-up: ${s.concept_name}`,
        rationale: "You know this well — a quick win will build momentum.",
        suggested_module: "flashcards",
        score: 2.5,
        estimated_minutes: 3,
        concept_id: s.concept_id,
      });
    }
  }

  // Time-budget filter
  const budget = ctx.time_budget_minutes;
  const filtered = typeof budget === "number"
    ? recs.filter(r => (r.estimated_minutes ?? 0) <= budget)
    : recs;

  filtered.sort((a, b) => b.score - a.score);
  return filtered;
}
