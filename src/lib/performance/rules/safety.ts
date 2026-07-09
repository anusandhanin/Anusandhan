import type { PerformanceSnapshot, SafetyLimits } from "../types";
import { DEFAULT_SAFETY } from "../types";

export interface SafetyEvalInput {
  evaluationScore?: number;
  accuracy?: number;
  hallucinationRate?: number;
  failureRate?: number;
  latencyPctChange?: number;
  totalCostUSD?: number;
  studentSatisfaction?: number;
}

export interface SafetyVerdict {
  ok: boolean;
  violations: string[];
}

export function evaluateSafety(input: SafetyEvalInput, limits: SafetyLimits = DEFAULT_SAFETY): SafetyVerdict {
  const v: string[] = [];
  if (input.evaluationScore !== undefined && input.evaluationScore < limits.minEvaluationScore)
    v.push(`evaluationScore ${input.evaluationScore} < ${limits.minEvaluationScore}`);
  if (input.accuracy !== undefined && input.accuracy < limits.minAccuracy)
    v.push(`accuracy ${input.accuracy} < ${limits.minAccuracy}`);
  if (input.hallucinationRate !== undefined && input.hallucinationRate > limits.maxHallucinationRate)
    v.push(`hallucination ${input.hallucinationRate} > ${limits.maxHallucinationRate}`);
  if (input.failureRate !== undefined && input.failureRate > limits.maxFailureRate)
    v.push(`failure ${input.failureRate} > ${limits.maxFailureRate}`);
  if (input.latencyPctChange !== undefined && input.latencyPctChange > limits.maxLatencyRegressionPct)
    v.push(`latency regression ${input.latencyPctChange}% > ${limits.maxLatencyRegressionPct}%`);
  if (limits.maxBudgetUSD !== undefined && (input.totalCostUSD ?? 0) > limits.maxBudgetUSD)
    v.push(`cost ${input.totalCostUSD} > budget ${limits.maxBudgetUSD}`);
  if (limits.minStudentSatisfaction !== undefined && input.studentSatisfaction !== undefined && input.studentSatisfaction < limits.minStudentSatisfaction)
    v.push(`satisfaction ${input.studentSatisfaction} < ${limits.minStudentSatisfaction}`);
  return { ok: v.length === 0, violations: v };
}

export function derivePctChange(
  before: PerformanceSnapshot,
  after: PerformanceSnapshot,
  metric: keyof PerformanceSnapshot,
): number | undefined {
  const b = before[metric] as number | undefined;
  const a = after[metric] as number | undefined;
  if (typeof a !== "number" || typeof b !== "number" || b === 0) return undefined;
  return ((a - b) / b) * 100;
}
