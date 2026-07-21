/**
 * Study Journey — per-concept progression through
 * not-started → learning → practicing → revising → mastered.
 *
 * Derives stage from unified mastery bands + touch recency. Pure.
 */
import type { UnifiedMastery } from "@/lib/rc6";
import type { JourneyNode, JourneyStage, StudyJourney } from "./types";

function stageFrom(m: UnifiedMastery): JourneyStage {
  const hasPractice = m.contributions.some((c) => (c.key === "pyqAccuracy" || c.key === "quizAccuracy") && c.value > 0.2);
  const hasRevision = m.contributions.some((c) => c.key === "revisionRecencyDays" && c.value > 0.4);
  if (m.score >= 85) return "mastered";
  if (m.score >= 60 && hasRevision) return "revising";
  if (m.score >= 40 && hasPractice) return "practicing";
  if (m.score > 0) return "learning";
  return "not-started";
}

export function buildStudyJourney(masteries: UnifiedMastery[], titles?: Record<string, string>): StudyJourney {
  const nodes: JourneyNode[] = masteries.map((m) => ({
    conceptId: m.conceptId,
    title: titles?.[m.conceptId] ?? m.conceptId,
    stage: stageFrom(m),
    mastery: m.score,
    lastTouchedAt: m.updatedAt,
  }));

  const total = nodes.length;
  const mastered = nodes.filter((n) => n.stage === "mastered").length;
  const percent = total > 0 ? Math.round((mastered / total) * 100) : 0;

  return { nodes, summary: { mastered, total, percent } };
}
