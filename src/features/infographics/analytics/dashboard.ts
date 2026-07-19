/**
 * Per-infographic analytics + AI insights.
 * Deterministic aggregation from event streams — no framework imports.
 */

import type { InfographicArtifact } from "../learning/artifact";

export interface AnalyticsEvent {
  type:
    | "view" | "study" | "revision" | "quiz" | "flashcard"
    | "download" | "print" | "share" | "edit" | "generated";
  at: string;
  durationSec?: number;
  accuracy?: number;
  meta?: Record<string, unknown>;
}

export interface AnalyticsSummary {
  views: number;
  studyTimeSec: number;
  revisionCount: number;
  quizAccuracy?: number;
  flashcardAccuracy?: number;
  mastery: number;
  downloads: number;
  prints: number;
  shares: number;
  relatedConceptsLearned: number;
}

export function summarize(
  artifact: InfographicArtifact,
  events: AnalyticsEvent[],
): AnalyticsSummary {
  const s: AnalyticsSummary = {
    views: 0, studyTimeSec: 0, revisionCount: 0,
    downloads: 0, prints: 0, shares: 0,
    mastery: artifact.mastery.score,
    relatedConceptsLearned: artifact.knowledgeNodes.filter((n) => n.role !== "main").length,
  };
  let quizSum = 0, quizN = 0, cardSum = 0, cardN = 0;
  for (const e of events) {
    switch (e.type) {
      case "view": s.views++; break;
      case "study": s.studyTimeSec += e.durationSec ?? 0; break;
      case "revision": s.revisionCount++; break;
      case "download": s.downloads++; break;
      case "print": s.prints++; break;
      case "share": s.shares++; break;
      case "quiz":
        if (typeof e.accuracy === "number") { quizSum += e.accuracy; quizN++; } break;
      case "flashcard":
        if (typeof e.accuracy === "number") { cardSum += e.accuracy; cardN++; } break;
    }
  }
  if (quizN) s.quizAccuracy = quizSum / quizN;
  if (cardN) s.flashcardAccuracy = cardSum / cardN;
  return s;
}

// ────────────────────────────────────────────────────────────────────────────
// AI Insights — placeholder heuristics; a model-backed variant can replace
// `computeInsights` behind the same signature.
// ────────────────────────────────────────────────────────────────────────────

export type InsightKind =
  | "most-important"
  | "hardest-section"
  | "needs-simplification"
  | "likely-exam-question"
  | "frequently-forgotten"
  | "recommended-next-topic"
  | "suggested-revision-date";

export interface Insight {
  kind: InsightKind;
  title: string;
  detail?: string;
  refId?: string;
  at?: string;
}

export function computeInsights(
  artifact: InfographicArtifact,
  summary: AnalyticsSummary,
): Insight[] {
  const out: Insight[] = [];
  if (summary.mastery < 0.4) {
    out.push({ kind: "frequently-forgotten", title: "You forget this topic often", detail: "Schedule a shorter, more frequent review." });
  }
  if (artifact.mastery.nextReviewAt) {
    out.push({ kind: "suggested-revision-date", title: "Next review", at: artifact.mastery.nextReviewAt });
  }
  const main = artifact.knowledgeNodes.find((n) => n.role === "main");
  if (main) {
    out.push({ kind: "most-important", title: `Focus on ${main.label}` });
  }
  const related = artifact.knowledgeNodes.find((n) => n.role === "related");
  if (related) {
    out.push({ kind: "recommended-next-topic", title: `Next: ${related.label}` });
  }
  return out;
}
