/**
 * RC5 — Learning Health explainer.
 *
 * Turns a set of raw signals into a component breakdown with plain-
 * language reasoning and one actionable improvement per component.
 */

import type { LearningHealthBreakdown, LearningHealthComponent } from "./types";

export type LearningHealthSignals = {
  studyDaysLast14?: number;                 // 0..14
  revisionsOnTimeRatio?: number;            // 0..1
  practiceAccuracy?: number;                // 0..1
  retentionRatio?: number;                  // 0..1 (recalled / seen)
  mockDelta?: number;                       // -1..+1
};

function statusFor(score: number): LearningHealthComponent["status"] {
  if (score >= 85) return "excellent";
  if (score >= 70) return "strong";
  if (score >= 50) return "moderate";
  return "needs-attention";
}

function clamp(n: number, lo = 0, hi = 100) { return Math.max(lo, Math.min(hi, n)); }

export function computeLearningHealth(signals: LearningHealthSignals): LearningHealthBreakdown {
  const consistency = clamp(((signals.studyDaysLast14 ?? 0) / 14) * 100);
  const revision = clamp((signals.revisionsOnTimeRatio ?? 0) * 100);
  const practice = clamp((signals.practiceAccuracy ?? 0) * 100);
  const retention = clamp((signals.retentionRatio ?? 0) * 100);
  const mock = clamp(50 + (signals.mockDelta ?? 0) * 50);

  const components: LearningHealthComponent[] = [
    {
      key: "consistency", label: "Consistency", score: consistency, status: statusFor(consistency),
      reason: `Studied ${signals.studyDaysLast14 ?? 0} of the last 14 days.`,
      improve: "Aim for at least one focused session daily, even 20 minutes.",
    },
    {
      key: "revision", label: "Revision", score: revision, status: statusFor(revision),
      reason: `${Math.round(revision)}% of scheduled revisions completed on time.`,
      improve: "Clear the oldest overdue revision first — it protects retention.",
    },
    {
      key: "practice", label: "Practice", score: practice, status: statusFor(practice),
      reason: `Recent practice accuracy: ${Math.round(practice)}%.`,
      improve: "Do short targeted quizzes on your weakest concepts.",
    },
    {
      key: "retention", label: "Retention", score: retention, status: statusFor(retention),
      reason: `Recalled ${Math.round(retention)}% of previously learned concepts.`,
      improve: "Add a 10-minute flashcard review before deep study.",
    },
    {
      key: "mock", label: "Mock performance", score: mock, status: statusFor(mock),
      reason: `Trend vs last mock: ${(signals.mockDelta ?? 0) >= 0 ? "+" : ""}${Math.round((signals.mockDelta ?? 0) * 100)}%.`,
      improve: "Analyse your last review, not just the score.",
    },
  ];

  const overall = Math.round(components.reduce((s, c) => s + c.score, 0) / components.length);
  return { overall, components };
}
