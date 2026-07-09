/**
 * Learning Insights — human-readable observations for the workspace.
 * Pure derivation; never mutates the KG.
 */

import type { LearningSignals } from "./learning-signals";
import type { LearningProfile } from "./learning-profile";

export type LearningInsightKind =
  | "improvement" | "regression" | "streak" | "risk"
  | "readiness" | "efficiency" | "habit";

export type LearningInsight = {
  kind: LearningInsightKind;
  title: string;
  detail: string;
  score: number;   // 0..1 impact
};

export function generateInsights(
  s: LearningSignals, p: LearningProfile,
): LearningInsight[] {
  const out: LearningInsight[] = [];

  if (s.revision.recovery_rate > 0.1) {
    out.push({ kind: "improvement", title: "Retention is improving",
      detail: `Rolling confidence up by ${Math.round(s.revision.recovery_rate * 100)}% recently.`,
      score: Math.min(1, s.revision.recovery_rate * 4) });
  }
  if (p.confidence < 0.4) {
    out.push({ kind: "risk", title: "Confidence dip",
      detail: "Practice + flashcard accuracy suggest a refresh is due.", score: 1 - p.confidence });
  }
  if (p.consistency >= 0.7) {
    out.push({ kind: "streak", title: `${Math.max(s.habits.streak_days, s.revision.streak_days)}-day streak`,
      detail: "Consistency is compounding — keep it up.", score: p.consistency });
  }
  if (typeof s.exam.days_to_exam === "number" && s.exam.days_to_exam <= 14) {
    out.push({ kind: "readiness", title: `Exam readiness: ${Math.round(p.exam_readiness * 100)}%`,
      detail: `${s.exam.days_to_exam} day(s) to exam.`, score: 1 - p.exam_readiness });
  }
  if (s.habits.learning_velocity > 2 && s.practice.accuracy > 0.7) {
    out.push({ kind: "efficiency", title: "High-yield sessions",
      detail: "You're solving accurately and quickly — expand difficulty.", score: 0.8 });
  }
  if (s.habits.session_length_min > 90) {
    out.push({ kind: "habit", title: "Long study block",
      detail: "Insert a break — spaced sessions retain better.", score: 0.6 });
  }
  if (p.forgotten_concepts.length > 5) {
    out.push({ kind: "regression", title: `${p.forgotten_concepts.length} concepts slipping`,
      detail: "Schedule a targeted revision run to recover.", score: Math.min(1, p.forgotten_concepts.length / 10) });
  }
  return out.sort((a, b) => b.score - a.score);
}
