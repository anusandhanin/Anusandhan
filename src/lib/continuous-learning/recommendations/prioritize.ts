import type { Recommendation } from "../shared/types";

export interface PrioritizationWeights {
  roi?: number;
  quality?: number;
  latency?: number;
  cost?: number;
  effort?: number;
  risk?: number;
}

const DEFAULT: Required<PrioritizationWeights> = {
  roi: 0.3,
  quality: 0.2,
  latency: 0.15,
  cost: 0.15,
  effort: 0.1,
  risk: 0.1,
};

const RISK_PEN = { low: 0, medium: 0.4, high: 0.8 } as const;
const EFFORT_PEN = { trivial: 0, small: 0.2, medium: 0.5, large: 0.9 } as const;

export function prioritize(recs: Recommendation[], weights: PrioritizationWeights = {}): Recommendation[] {
  const w = { ...DEFAULT, ...weights };
  const scored = recs.map((r) => {
    const cost = r.estimatedCostSavings ?? 0;
    const latency = r.estimatedLatencyReduction ?? 0;
    const quality = r.estimatedQualityGain ?? 0;
    const roi = 0.4 * cost + 0.3 * (latency / 1000) + 0.3 * quality;
    const score =
      w.roi * norm(roi, 5) +
      w.quality * quality +
      w.latency * norm(latency, 3000) +
      w.cost * norm(cost, 5) -
      w.effort * EFFORT_PEN[r.effort] -
      w.risk * RISK_PEN[r.risk];
    return { ...r, score: Math.max(0, Math.min(1, score + (r.score ?? 0) * 0.3)) };
  });
  return scored.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
}

function norm(v: number, ref: number): number {
  if (!ref) return 0;
  return Math.min(1, v / ref);
}
