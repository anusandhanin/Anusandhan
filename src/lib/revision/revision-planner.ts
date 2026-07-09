/**
 * Revision Planner.
 *
 * Builds a mode-appropriate, priority-ordered revision plan from
 * caller-supplied candidates. Never generates content itself — content
 * production is delegated to the injected AI generator in `revision-engine`.
 */

import {
  rankCandidates, type PrioritySignals, type RevisionSourceKind, type ScoredCandidate,
} from "./revision-priority";

export type RevisionMode =
  | "quick" | "deep" | "formula" | "rapid_fire"
  | "weak_topics" | "before_exam" | "custom";

export type RevisionItemKind =
  | "concept" | "flashcard" | "note" | "highlight"
  | "formula" | "practice_mistake" | "summary" | "mnemonic";

export type RevisionItem = {
  id: string;
  kind: RevisionItemKind;
  title: string;
  concept_ids: string[];
  source: RevisionSourceKind;
  ref?: { note_id?: string; flashcard_id?: string; chapter_id?: string; paragraph_index?: number };
  estimated_seconds: number;
};

export type PlanCandidate = { item: RevisionItem; signals: PrioritySignals };

export type RevisionPlan = {
  id: string;
  user_id: string;
  correlation_id: string;
  mode: RevisionMode;
  generated_at: string;
  target_duration_seconds: number;
  items: ScoredCandidate<RevisionItem>[];
  metrics: { total_seconds: number; item_count: number; sources: RevisionSourceKind[] };
};

const MODE_DEFAULTS: Record<RevisionMode, { target: number; kinds?: RevisionItemKind[] }> = {
  quick:       { target: 10 * 60 },
  deep:        { target: 45 * 60 },
  formula:     { target: 15 * 60, kinds: ["formula", "flashcard"] },
  rapid_fire:  { target: 5 * 60,  kinds: ["flashcard", "mnemonic", "summary"] },
  weak_topics: { target: 30 * 60 },
  before_exam: { target: 60 * 60 },
  custom:      { target: 20 * 60 },
};

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function buildPlan(input: {
  user_id: string;
  mode: RevisionMode;
  candidates: PlanCandidate[];
  correlation_id?: string;
  target_duration_seconds?: number;
  kind_filter?: RevisionItemKind[];
}): RevisionPlan {
  const cfg = MODE_DEFAULTS[input.mode];
  const target = input.target_duration_seconds ?? cfg.target;
  const kinds = input.kind_filter ?? cfg.kinds;

  const pool = kinds
    ? input.candidates.filter((c) => kinds.includes(c.item.kind))
    : input.candidates;

  const ranked = rankCandidates(pool);
  const picked: ScoredCandidate<RevisionItem>[] = [];
  let elapsed = 0;
  for (const c of ranked) {
    if (elapsed + c.item.estimated_seconds > target && picked.length) break;
    picked.push(c);
    elapsed += c.item.estimated_seconds;
    if (elapsed >= target) break;
  }
  if (!picked.length && ranked.length) picked.push(ranked[0]);

  const sources = Array.from(new Set(picked.map((p) => p.item.source)));
  return {
    id: genId("plan"),
    user_id: input.user_id,
    correlation_id: input.correlation_id ?? genId("cor"),
    mode: input.mode,
    generated_at: new Date().toISOString(),
    target_duration_seconds: target,
    items: picked,
    metrics: { total_seconds: elapsed, item_count: picked.length, sources },
  };
}

/**
 * Exam-countdown adjustment: increases intensity as exam day approaches.
 * Returns a new plan target + kind filter without mutating inputs.
 */
export function adjustForExamCountdown(base: RevisionMode, days_to_exam: number): {
  mode: RevisionMode; target_duration_seconds: number; kind_filter?: RevisionItemKind[];
} {
  const cfg = MODE_DEFAULTS[base];
  if (days_to_exam <= 3) {
    return { mode: "before_exam", target_duration_seconds: 90 * 60, kind_filter: ["summary", "formula", "flashcard", "mnemonic"] };
  }
  if (days_to_exam <= 7) {
    return { mode: "weak_topics", target_duration_seconds: 45 * 60, kind_filter: cfg.kinds };
  }
  return { mode: base, target_duration_seconds: cfg.target, kind_filter: cfg.kinds };
}
