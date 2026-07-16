/**
 * RC2 Effectiveness Metrics — learner-friendly translation of
 * observations already tracked by the Learning Effectiveness
 * Framework. Additive: no new event pipelines.
 */

import { listObservations } from "@/lib/learning-effectiveness";
import type { EvidenceMetric } from "@/lib/learning-effectiveness";

export interface RetentionWindow {
  windowDays: number;
  retention: number;   // 0..1
  sample: number;
}

const DAYS = [1, 3, 7, 30];

function daysAgo(iso: string): number {
  return (Date.now() - new Date(iso).getTime()) / 86_400_000;
}

export function retentionCurve(userId: string): RetentionWindow[] {
  const obs = listObservations(userId).filter((o) => o.metric === "retention");
  return DAYS.map((w) => {
    const bucket = obs.filter((o) => daysAgo(o.observedAt) <= w);
    const value = bucket.length
      ? bucket.reduce((a, b) => a + (b.value || 0), 0) / bucket.length
      : 0;
    return { windowDays: w, retention: Math.max(0, Math.min(1, value)), sample: bucket.length };
  });
}

export interface LearnerFriendlyMetrics {
  retentionByWindow: RetentionWindow[];
  accuracyTrend: number;             // slope, -1..+1
  confidenceCalibration: number;     // 0..1 (1 = perfectly calibrated)
  guessRate: number;                 // 0..1
  recoveryRate: number;              // 0..1 (post-mistake improvement)
  improvementVelocity: number;       // arbitrary, 0..∞
  updatedAt: string;
}

function meanBy(list: number[]): number {
  return list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0;
}

function slope(values: number[]): number {
  if (values.length < 2) return 0;
  const n = values.length;
  const xs = values.map((_, i) => i);
  const mx = meanBy(xs), my = meanBy(values);
  let num = 0, den = 0;
  for (let i = 0; i < n; i += 1) {
    num += (xs[i] - mx) * (values[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den ? Math.max(-1, Math.min(1, num / den)) : 0;
}

function series(userId: string, metric: EvidenceMetric): number[] {
  return listObservations(userId)
    .filter((o) => o.metric === metric)
    .sort((a, b) => a.observedAt.localeCompare(b.observedAt))
    .map((o) => o.value);
}

export function learnerFriendlyMetrics(userId: string): LearnerFriendlyMetrics {
  const accuracy = series(userId, "accuracy");
  const confidence = series(userId, "confidence");
  const reattempt = series(userId, "reattempt_performance");
  const accuracyTrend = slope(accuracy);
  const calibration =
    accuracy.length && confidence.length
      ? 1 - Math.min(1, Math.abs(meanBy(accuracy) - meanBy(confidence)))
      : 0;
  const guessRate = confidence.length
    ? Math.max(0, Math.min(1, meanBy(confidence.map((c, i) =>
        (accuracy[i] ?? 0) < 0.3 && c > 0.6 ? 1 : 0))))
    : 0;
  const recoveryRate = reattempt.length ? Math.max(0, Math.min(1, meanBy(reattempt))) : 0;
  const improvementVelocity = Math.max(0, accuracyTrend) * 10;

  return {
    retentionByWindow: retentionCurve(userId),
    accuracyTrend,
    confidenceCalibration: calibration,
    guessRate,
    recoveryRate,
    improvementVelocity,
    updatedAt: new Date().toISOString(),
  };
}
