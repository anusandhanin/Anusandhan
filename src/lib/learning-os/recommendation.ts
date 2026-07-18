/**
 * LearningRecommendationEngine — the next-best-action layer.
 *
 * Aggregates per-capability recommendations from the runtime and blends
 * them with universal signals (mastery, weakness, streak, fatigue,
 * confidence, exam relevance). Deterministic scoring; no I/O.
 */

import { runtime } from "./runtime";
import { graph } from "./graph";
import type { RecommendationContext, RuntimeRecommendation } from "./types";

export interface NextBestAction extends RuntimeRecommendation {
  rank: number;
}

export async function nextBestActions(
  ctx: RecommendationContext,
  limit = 5,
): Promise<NextBestAction[]> {
  const base = await runtime.recommend(ctx);

  const adjusted = base.map((rec) => {
    let score = rec.score;

    if (ctx.fatigueScore && ctx.fatigueScore > 0.6) score -= 0.15;
    if (ctx.streakDays && ctx.streakDays > 3) score += 0.05;
    if (ctx.confidence !== undefined) score += (ctx.confidence - 0.5) * 0.1;

    // Weak-concept boost when the capability covers a weak concept.
    if (ctx.weakConcepts?.length) {
      const covers = graph
        .neighbors(`cap:${rec.capabilityId}`, "covers")
        .map((e) => e.to.replace(/^con:/, ""));
      if (covers.some((c) => ctx.weakConcepts!.includes(c))) score += 0.2;
    }

    return { ...rec, score };
  });

  return adjusted
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r, i) => ({ ...r, rank: i + 1 }));
}
