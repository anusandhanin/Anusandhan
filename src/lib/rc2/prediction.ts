/**
 * RC2 Prediction Models — evidence-anchored estimates with explicit
 * uncertainty bands. Deliberately simple/interpretable, never a
 * black box.
 */

import type { Prediction } from "./types";
import { computeLearningHealth } from "./learning-intelligence-facade";
import { learnerFriendlyMetrics } from "./effectiveness-metrics";

function band(value: number, uncertainty: number, min = 0, max = 1) {
  return {
    value: Math.max(min, Math.min(max, value)),
    lower: Math.max(min, value - uncertainty),
    upper: Math.min(max, value + uncertainty),
  };
}

export function predictExamReadiness(userId: string): Prediction<number> {
  const h = computeLearningHealth(userId);
  const uncertainty = 0.2 * (1 - h.confidence);
  const { value, lower, upper } = band(h.readiness, uncertainty);
  return {
    value, lower, upper,
    rationale: [
      `Composite of mastery, retention, completion, focus`,
      `Confidence widens the band when evidence is thin`,
    ],
    confidence: h.confidence,
    updatedAt: new Date().toISOString(),
  };
}

export function predictMockScoreRange(userId: string, maxScore = 100): Prediction<number> {
  const h = computeLearningHealth(userId);
  const m = learnerFriendlyMetrics(userId);
  const base = 0.4 * h.readiness + 0.3 * (0.5 + m.accuracyTrend / 2) + 0.3 * m.confidenceCalibration;
  const uncertainty = 0.25 * (1 - h.confidence);
  const b = band(base, uncertainty);
  return {
    value: Math.round(b.value * maxScore),
    lower: Math.round((b.lower ?? 0) * maxScore),
    upper: Math.round((b.upper ?? 1) * maxScore),
    rationale: [
      `Blends readiness, accuracy trend, and calibration`,
      `Uncertainty reflects available evidence`,
    ],
    confidence: h.confidence,
    updatedAt: new Date().toISOString(),
  };
}

export function predictRetentionDecayDays(userId: string): Prediction<number> {
  const h = computeLearningHealth(userId);
  // heuristic: healthier retention ⇒ longer half-life
  const halfLife = 1 + h.retention * 20; // 1..21 days
  return {
    value: Math.round(halfLife),
    lower: Math.max(1, Math.round(halfLife * 0.6)),
    upper: Math.round(halfLife * 1.4),
    rationale: [
      `Approximate half-life derived from retention signal`,
      `Revising within the window keeps concepts stable`,
    ],
    confidence: h.confidence,
    updatedAt: new Date().toISOString(),
  };
}
