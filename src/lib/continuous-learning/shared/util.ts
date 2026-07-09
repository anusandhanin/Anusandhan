import type {
  Effort,
  Priority,
  Recommendation,
  RecommendationCategory,
  Risk,
  Severity,
} from "./types";

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

export function nowMs(): number {
  return Date.now();
}

export function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function avg(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

export function scoreToPriority(score: number): Priority {
  if (score >= 0.9) return "P0";
  if (score >= 0.75) return "P1";
  if (score >= 0.5) return "P2";
  if (score >= 0.25) return "P3";
  return "P4";
}

export interface DraftRecommendation {
  title: string;
  description: string;
  category: RecommendationCategory;
  impact: Severity;
  confidence: number;
  risk: Risk;
  effort: Effort;
  affectedAgents?: string[];
  affectedWorkflows?: string[];
  affectedPrompts?: string[];
  affectedProviders?: string[];
  estimatedCostSavings?: number;
  estimatedQualityGain?: number;
  estimatedLatencyReduction?: number;
  exampleFix?: string;
  metadata?: Record<string, unknown>;
}

const IMPACT_WEIGHT: Record<Severity, number> = {
  info: 0.1,
  low: 0.3,
  medium: 0.55,
  high: 0.8,
  critical: 1,
};
const RISK_PENALTY: Record<Risk, number> = { low: 0, medium: 0.1, high: 0.25 };
const EFFORT_PENALTY: Record<Effort, number> = {
  trivial: 0,
  small: 0.05,
  medium: 0.15,
  large: 0.3,
};

export function draftToRecommendation(d: DraftRecommendation): Recommendation {
  const impact = IMPACT_WEIGHT[d.impact];
  const raw =
    0.5 * impact + 0.3 * clamp(d.confidence) - RISK_PENALTY[d.risk] - EFFORT_PENALTY[d.effort];
  const score = clamp(raw + 0.2); // bias so useful signals surface
  return {
    id: newId("rec"),
    createdAt: nowMs(),
    status: "pending",
    priority: scoreToPriority(score),
    score,
    ...d,
  };
}
