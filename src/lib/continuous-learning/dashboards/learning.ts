import type { LearningStore } from "../storage/store";
import type { Recommendation } from "../shared/types";

export interface LearningDashboardData {
  totals: {
    recommendations: number;
    deployed: number;
    rolledBack: number;
    experiments: number;
  };
  pipeline: Record<Recommendation["status"], number>;
  byCategory: Record<string, number>;
  topRecommendations: Recommendation[];
  optimizationTimeline: Array<{ at: number; status: string; recommendationId: string }>;
}

export function buildLearningDashboard(store: LearningStore): LearningDashboardData {
  const pipeline: Record<Recommendation["status"], number> = {
    pending: 0,
    approved: 0,
    rejected: 0,
    deployed: 0,
    "rolled-back": 0,
    experimenting: 0,
  };
  const byCategory: Record<string, number> = {};
  for (const r of store.recommendations) {
    pipeline[r.status]++;
    byCategory[r.category] = (byCategory[r.category] ?? 0) + 1;
  }
  return {
    totals: {
      recommendations: store.recommendations.length,
      deployed: store.optimizations.filter((o) => o.status === "deployed").length,
      rolledBack: store.optimizations.filter((o) => o.status === "rolled-back").length,
      experiments: 0,
    },
    pipeline,
    byCategory,
    topRecommendations: [...store.recommendations]
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
      .slice(0, 10),
    optimizationTimeline: store.optimizations.map((o) => ({
      at: o.deployedAt,
      status: o.status,
      recommendationId: o.recommendationId,
    })),
  };
}
