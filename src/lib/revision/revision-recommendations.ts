/**
 * Revision Recommendations — turns analytics + upcoming exams into
 * actionable suggestions for the workspace / Raman coach.
 */

import type { RevisionAnalytics } from "./revision-analytics";
import type { RevisionMode } from "./revision-planner";

export type RevisionRecommendationKind =
  | "start-daily-revision" | "recover-weak-topics" | "formula-refresh"
  | "before-exam-blitz"    | "rapid-fire-warmup"   | "deep-consolidation"
  | "take-a-break";

export type RevisionRecommendation = {
  kind: RevisionRecommendationKind;
  reason: string;
  suggested_mode?: RevisionMode;
  priority: number; // 0..1
};

export function recommendRevision(input: {
  analytics: RevisionAnalytics;
  weak_concept_count?: number;
  days_to_exam?: number;
  minutes_available?: number;
}): RevisionRecommendation[] {
  const recs: RevisionRecommendation[] = [];
  const a = input.analytics;

  if (typeof input.days_to_exam === "number" && input.days_to_exam <= 3) {
    recs.push({
      kind: "before-exam-blitz",
      reason: `Exam in ${input.days_to_exam} day(s) — run a high-yield blitz.`,
      suggested_mode: "before_exam",
      priority: 1,
    });
  }
  if ((input.weak_concept_count ?? 0) > 0) {
    recs.push({
      kind: "recover-weak-topics",
      reason: `${input.weak_concept_count} weak concept(s) need attention.`,
      suggested_mode: "weak_topics",
      priority: 0.9,
    });
  }
  if (a.current_streak_days === 0) {
    recs.push({
      kind: "start-daily-revision",
      reason: "Break in the streak — a quick revision restarts momentum.",
      suggested_mode: "quick",
      priority: 0.7,
    });
  }
  if (a.retention_index < 0.5 && a.sessions > 0) {
    recs.push({
      kind: "deep-consolidation",
      reason: "Retention is below 50% — schedule a deep revision.",
      suggested_mode: "deep",
      priority: 0.75,
    });
  }
  if ((input.minutes_available ?? 15) <= 10) {
    recs.push({
      kind: "rapid-fire-warmup",
      reason: "Short window — do a rapid-fire burst.",
      suggested_mode: "rapid_fire",
      priority: 0.6,
    });
  }
  if (a.total_ms > 90 * 60 * 1000) {
    recs.push({
      kind: "take-a-break",
      reason: "You've revised a lot today — a break improves retention.",
      priority: 0.4,
    });
  }
  if (!recs.length) {
    recs.push({
      kind: "formula-refresh",
      reason: "Keep formulas fresh with a quick sheet.",
      suggested_mode: "formula",
      priority: 0.5,
    });
  }
  return recs.sort((a, b) => b.priority - a.priority);
}
