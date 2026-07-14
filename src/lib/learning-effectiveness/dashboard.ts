/**
 * Quality Dashboard — internal, aggregated read model for admin /
 * developer surfaces. Pure derivation over existing store contents.
 */

import { listRecommendationEvaluations } from "./recommendations";
import { allStrategyEffectiveness } from "./strategies";
import { allJourneyEffectiveness } from "./journey-effectiveness";
import { allCapabilityEffectiveness } from "./capability-effectiveness";
import { allExperimentResults } from "./experiments";

export interface QualityDashboardSnapshot {
  recommendation: {
    total: number;
    accepted: number;
    completed: number;
    successful: number;
    acceptanceRate: number;
    successRate: number;
  };
  journey: {
    definitions: number;
    averageCompletionRate: number;
    averageScore: number;
  };
  strategy: {
    definitions: number;
    averageCompletionRate: number;
    averageScore: number;
    best?: { id: string; score: number };
  };
  capability: {
    tracked: number;
    averageScore: number;
    top?: { capability: string; score: number };
  };
  experiments: {
    total: number;
    withWinner: number;
    rollbackFlagged: number;
  };
  updatedAt: string;
}

function avg(nums: number[]): number {
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
}

export function qualityDashboard(userId: string): QualityDashboardSnapshot {
  const recs = listRecommendationEvaluations(userId);
  const accepted = recs.filter((r) =>
    ["accepted", "started", "completed", "successful"].includes(r.recommendation.status),
  ).length;
  const completed = recs.filter((r) =>
    ["completed", "successful"].includes(r.recommendation.status),
  ).length;
  const successful = recs.filter((r) => r.successful).length;

  const strategies = allStrategyEffectiveness(userId);
  const journeys = allJourneyEffectiveness(userId);
  const capabilities = allCapabilityEffectiveness(userId);
  const experiments = allExperimentResults(userId);

  const bestStrategy = strategies.slice().sort((a, b) => b.score.overall - a.score.overall)[0];
  const topCap = capabilities.slice().sort((a, b) => b.score.overall - a.score.overall)[0];

  return {
    recommendation: {
      total: recs.length,
      accepted,
      completed,
      successful,
      acceptanceRate: recs.length ? accepted / recs.length : 0,
      successRate: recs.length ? successful / recs.length : 0,
    },
    journey: {
      definitions: journeys.length,
      averageCompletionRate: avg(journeys.map((j) => j.completionRate)),
      averageScore: avg(journeys.map((j) => j.score.overall)),
    },
    strategy: {
      definitions: strategies.length,
      averageCompletionRate: avg(strategies.map((s) => s.completionRate)),
      averageScore: avg(strategies.map((s) => s.score.overall)),
      best: bestStrategy ? { id: bestStrategy.strategyId, score: bestStrategy.score.overall } : undefined,
    },
    capability: {
      tracked: capabilities.length,
      averageScore: avg(capabilities.map((c) => c.score.overall)),
      top: topCap ? { capability: topCap.capability, score: topCap.score.overall } : undefined,
    },
    experiments: {
      total: experiments.length,
      withWinner: experiments.filter((e) => Boolean(e.winner)).length,
      rollbackFlagged: experiments.filter((e) => e.rollback).length,
    },
    updatedAt: new Date().toISOString(),
  };
}
