import type { OptimizationAction, PerformanceSnapshot, Recommendation, Subsystem } from "../types";

let counter = 0;
const rid = () => `rec_${Date.now().toString(36)}_${(counter++).toString(36)}`;

function rec(
  subsystem: Subsystem,
  title: string,
  rationale: string,
  action: OptimizationAction,
  overrides: Partial<Recommendation> = {},
): Recommendation {
  return {
    id: rid(),
    subsystem,
    title,
    rationale,
    action,
    impact: "medium",
    difficulty: "easy",
    confidence: 0.7,
    risk: "low",
    ...overrides,
  };
}

/** Cheap heuristic recommender across the tracked snapshot. */
export function recommend(s: PerformanceSnapshot): Recommendation[] {
  const out: Recommendation[] = [];

  if ((s.cacheHitRatio ?? 1) < 0.6) {
    out.push(rec("cache", "Increase cache TTL",
      "Cache hit ratio below 60% — extend TTL and prewarm hot keys.",
      { kind: "adjust-cache", scope: "llm", ttlMs: 15 * 60_000, enabled: true },
      { impact: "high", expectedLatencyReductionMs: 250, confidence: 0.75 }));
  }
  if ((s.llmLatencyMs ?? 0) > 1500) {
    out.push(rec("provider", "Route more traffic to a faster provider",
      "LLM p95 latency > 1.5s.",
      { kind: "route-provider", provider: "groq", trafficPct: 20 },
      { impact: "medium", expectedLatencyReductionMs: 400, confidence: 0.6, risk: "medium" }));
  }
  if ((s.promptTokens ?? 0) > 6000) {
    out.push(rec("cost", "Compress prompt context",
      "Prompt tokens > 6k — summarize history and dedupe documents.",
      { kind: "compress-prompt", ratio: 0.6 },
      { impact: "high", expectedSavingsUSD: 0.02, confidence: 0.7 }));
  }
  if ((s.searchLatencyMs ?? 0) > 400) {
    out.push(rec("vector-search", "Reduce Top-K and enable reranking",
      "Vector search latency exceeds 400ms.",
      { kind: "adjust-topk", from: 20, to: 8 },
      { impact: "medium", expectedLatencyReductionMs: 180, confidence: 0.65 }));
  }
  if ((s.queueDepth ?? 0) > 1000) {
    out.push(rec("queue", "Scale up workers",
      "Queue depth backlog detected.",
      { kind: "adjust-workers", queue: "workflow", workers: 8 },
      { impact: "high", confidence: 0.8 }));
  }
  if ((s.retries ?? 0) > 25) {
    out.push(rec("retry", "Tighten retry policy",
      "High retry volume indicates flaky upstream — add circuit breaker.",
      {
        kind: "adjust-retry",
        policy: { attempts: 3, baseDelayMs: 250, maxDelayMs: 4000, jitter: true, strategy: "exponential", circuitBreakerFailures: 5 },
      },
      { impact: "medium", confidence: 0.7 }));
  }
  if ((s.averageParallelism ?? 1) < 1.2 && (s.workflowDurationMs ?? 0) > 2000) {
    out.push(rec("workflow", "Parallelize independent nodes",
      "Workflows are largely sequential.",
      { kind: "parallelize", nodes: [] },
      { impact: "high", expectedLatencyReductionMs: 600, confidence: 0.6, risk: "medium" }));
  }
  if ((s.costPerRequest ?? 0) > 0.05) {
    out.push(rec("cost", "Switch to a smaller model for simple requests",
      "Cost per request above target — try a mini model tier.",
      { kind: "switch-model", from: "openai/gpt-5.5", to: "openai/gpt-5-mini" },
      { impact: "high", expectedSavingsUSD: 0.03, confidence: 0.6, risk: "medium" }));
  }
  return out;
}
