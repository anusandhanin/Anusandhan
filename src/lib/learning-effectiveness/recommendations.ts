/**
 * Recommendation lifecycle — records the hypothesis, tracks state
 * transitions, and produces evaluations backed by observations.
 */

import type {
  ExpectedOutcome,
  OutcomeObservation,
  RecommendationLifecycle,
  RecommendationRecord,
} from "./types";
import {
  listObservations,
  listRecommendations,
  updateRecommendationStatus,
  upsertRecommendation,
} from "./store";
import { evaluateExpectation, scoreFromObservations } from "./scoring";
import type { CapabilityId, LearningIntent } from "@/lib/learning-capabilities";

function newId(): string {
  return `rec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export interface RecordRecommendationInput {
  userId: string;
  capability: CapabilityId;
  intent?: LearningIntent;
  reason: string;
  expected?: ExpectedOutcome[];
  strategyId?: string;
  journeyId?: string;
  experimentArm?: string;
  metadata?: Record<string, unknown>;
  id?: string;
}

export function recordRecommendation(input: RecordRecommendationInput): RecommendationRecord {
  const now = new Date().toISOString();
  const rec: RecommendationRecord = {
    id: input.id ?? newId(),
    userId: input.userId,
    capability: input.capability,
    intent: input.intent,
    reason: input.reason,
    expected: input.expected,
    status: "recommended",
    createdAt: now,
    updatedAt: now,
    strategyId: input.strategyId,
    journeyId: input.journeyId,
    experimentArm: input.experimentArm,
    metadata: input.metadata,
  };
  upsertRecommendation(rec);
  return rec;
}

export function transitionRecommendation(
  userId: string, id: string, status: RecommendationLifecycle,
  metadata?: Record<string, unknown>,
): RecommendationRecord | null {
  return updateRecommendationStatus(userId, id, status, metadata);
}

export interface RecommendationEvaluation {
  recommendation: RecommendationRecord;
  expectationsMet: number;
  expectationsTotal: number;
  observationCount: number;
  score: ReturnType<typeof scoreFromObservations>;
  successful: boolean;
  explanation: string[];
}

export function evaluateRecommendation(
  userId: string, id: string,
): RecommendationEvaluation | null {
  const rec = listRecommendations(userId).find((r) => r.id === id);
  if (!rec) return null;
  const observations: OutcomeObservation[] = listObservations(userId, { recommendationId: id });
  const score = scoreFromObservations(observations);

  let met = 0;
  const explanation: string[] = [];
  for (const exp of rec.expected ?? []) {
    const r = evaluateExpectation(observations, exp.metric, exp.direction, exp.targetDelta ?? 0.05);
    if (r.met) met += 1;
    explanation.push(
      `${exp.metric} ${exp.direction} target ${((exp.targetDelta ?? 0.05) * 100).toFixed(0)}% ` +
      `→ observed ${(r.observedDelta * 100).toFixed(1)}% (n=${r.sample})`,
    );
  }
  const total = (rec.expected ?? []).length;
  const successful = total > 0 ? met === total : score.overall >= 0.6 && score.confidence >= 0.3;
  return {
    recommendation: rec,
    expectationsMet: met,
    expectationsTotal: total,
    observationCount: observations.length,
    score,
    successful,
    explanation,
  };
}

export function listRecommendationEvaluations(userId: string): RecommendationEvaluation[] {
  return listRecommendations(userId)
    .map((r) => evaluateRecommendation(userId, r.id))
    .filter((v): v is RecommendationEvaluation => Boolean(v));
}
