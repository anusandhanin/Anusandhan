/**
 * RC2 Recommendation Engine — every recommendation carries the
 * signals that produced it. Pulls candidate hypotheses from the
 * Learning Intelligence Engine and Learning Effectiveness
 * Framework; scores and formats them uniformly.
 */

import type { RC2Recommendation, RecommendationKind } from "./types";
import { computeLearningHealth } from "./learning-intelligence-facade";
import { learnerFriendlyMetrics } from "./effectiveness-metrics";

interface Seed {
  kind: RecommendationKind;
  title: string;
  minutes: number;
  weight: number;
  evidence: RC2Recommendation["evidence"];
  rationale: string[];
}

function newId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function buildRecommendations(userId: string, limit = 5): RC2Recommendation[] {
  const health = computeLearningHealth(userId);
  const metrics = learnerFriendlyMetrics(userId);
  const seeds: Seed[] = [];

  if (health.retention < 0.5) {
    seeds.push({
      kind: "revise", title: "Revise weak concepts", minutes: 20, weight: 0.9,
      evidence: [{ signal: "retention", value: health.retention.toFixed(2) }],
      rationale: ["Retention dropped below 50%", "Spaced review will stabilize memory"],
    });
  }
  if (metrics.accuracyTrend < 0) {
    seeds.push({
      kind: "practice", title: "Targeted practice on recent mistakes", minutes: 25, weight: 0.8,
      evidence: [{ signal: "accuracyTrend", value: metrics.accuracyTrend.toFixed(2) }],
      rationale: ["Accuracy is trending downward", "Deliberate practice reverses regressions"],
    });
  }
  if (metrics.confidenceCalibration < 0.5 && metrics.guessRate > 0.3) {
    seeds.push({
      kind: "raman", title: "Talk through misconceptions with Raman", minutes: 15, weight: 0.75,
      evidence: [
        { signal: "calibration", value: metrics.confidenceCalibration.toFixed(2) },
        { signal: "guessRate", value: metrics.guessRate.toFixed(2) },
      ],
      rationale: ["High confidence + low accuracy signals hidden gaps"],
    });
  }
  if (health.focus < 0.4) {
    seeds.push({
      kind: "break", title: "Take a short break, then resume", minutes: 10, weight: 0.6,
      evidence: [{ signal: "focus", value: health.focus.toFixed(2) }],
      rationale: ["Focus quality is low", "Short recovery outperforms forced sessions"],
    });
  }
  if (health.readiness < 0.6) {
    seeds.push({
      kind: "mock", title: "Attempt a sectional mock test", minutes: 45, weight: 0.7,
      evidence: [{ signal: "readiness", value: health.readiness.toFixed(2) }],
      rationale: ["Readiness is below target for upcoming exam"],
    });
  }
  if (!seeds.length) {
    seeds.push({
      kind: "reflect", title: "Reflect on today's session", minutes: 5, weight: 0.4,
      evidence: [{ signal: "steady-state", value: "on-track" }],
      rationale: ["No pressing weaknesses detected — reinforce good habits"],
    });
  }

  return seeds
    .sort((a, b) => b.weight - a.weight)
    .slice(0, limit)
    .map((s) => ({
      id: newId("rec"),
      kind: s.kind,
      title: s.title,
      estimateMin: s.minutes,
      priority: s.weight,
      evidence: s.evidence,
      rationale: s.rationale,
      confidence: Math.min(1, health.confidence + 0.15),
      updatedAt: new Date().toISOString(),
    }));
}
