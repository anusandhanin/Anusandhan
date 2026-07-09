import type { AnalysisResult, WorkflowRunSample } from "../../shared/types";
import { avg, draftToRecommendation, newId, nowMs, percentile } from "../../shared/util";

export interface WorkflowFindings {
  totalRuns: number;
  failureRate: number;
  avgDurationMs: number;
  p95DurationMs: number;
  cacheHitRatio: number;
  slowNodes: Array<{ nodeId: string; workflowId: string; p95: number }>;
  expensiveNodes: Array<{ nodeId: string; workflowId: string; cost: number }>;
  deadWorkflows: string[];
  redundantRetries: Array<{ workflowId: string; retries: number }>;
}

export function analyzeWorkflows(samples: WorkflowRunSample[]): AnalysisResult<WorkflowFindings> {
  const total = samples.length;
  const failures = samples.filter((s) => !s.succeeded).length;
  const durations = samples.map((s) => s.finishedAt - s.startedAt);
  const cacheHits = samples.filter((s) => s.cacheHit).length;

  const byNode = groupBy(samples, (s) => `${s.workflowId}::${s.nodeId ?? "*"}`);
  const slowNodes = [...byNode.entries()]
    .map(([key, list]) => {
      const [workflowId, nodeId] = key.split("::");
      const p95 = percentile(list.map((r) => r.finishedAt - r.startedAt), 95);
      return { workflowId, nodeId, p95 };
    })
    .filter((n) => n.p95 > 5000)
    .sort((a, b) => b.p95 - a.p95)
    .slice(0, 10);

  const expensiveNodes = [...byNode.entries()]
    .map(([key, list]) => {
      const [workflowId, nodeId] = key.split("::");
      const cost = list.reduce((s, r) => s + (r.cost ?? 0), 0);
      return { workflowId, nodeId, cost };
    })
    .filter((n) => n.cost > 0)
    .sort((a, b) => b.cost - a.cost)
    .slice(0, 10);

  const usageByWorkflow = groupBy(samples, (s) => s.workflowId);
  const now = nowMs();
  const deadWorkflows = [...usageByWorkflow.entries()]
    .filter(([, list]) => list.length < 3 && list.every((r) => now - r.finishedAt > 1000 * 60 * 60 * 24 * 30))
    .map(([wf]) => wf);

  const redundantRetries = [...usageByWorkflow.entries()]
    .map(([workflowId, list]) => ({
      workflowId,
      retries: list.reduce((s, r) => s + (r.retries ?? 0), 0),
    }))
    .filter((r) => r.retries > 20)
    .sort((a, b) => b.retries - a.retries)
    .slice(0, 10);

  const findings: WorkflowFindings = {
    totalRuns: total,
    failureRate: total ? failures / total : 0,
    avgDurationMs: avg(durations),
    p95DurationMs: percentile(durations, 95),
    cacheHitRatio: total ? cacheHits / total : 0,
    slowNodes,
    expensiveNodes,
    deadWorkflows,
    redundantRetries,
  };

  const recs = [];
  for (const n of slowNodes.slice(0, 5)) {
    recs.push(
      draftToRecommendation({
        title: `Optimize slow node ${n.nodeId} in ${n.workflowId}`,
        description: `p95 latency ${n.p95.toFixed(0)}ms. Consider parallelism, caching, cheaper provider, or removing the step.`,
        category: "workflow",
        impact: n.p95 > 15000 ? "high" : "medium",
        confidence: 0.7,
        risk: "low",
        effort: "medium",
        affectedWorkflows: [n.workflowId],
        estimatedLatencyReduction: n.p95 * 0.3,
      }),
    );
  }
  for (const n of expensiveNodes.slice(0, 5)) {
    recs.push(
      draftToRecommendation({
        title: `Reduce cost of node ${n.nodeId} in ${n.workflowId}`,
        description: `Node accumulated $${n.cost.toFixed(4)}. Try smaller model, batching, or context reduction.`,
        category: "cost",
        impact: "medium",
        confidence: 0.7,
        risk: "medium",
        effort: "small",
        affectedWorkflows: [n.workflowId],
        estimatedCostSavings: n.cost * 0.4,
      }),
    );
  }
  if (findings.cacheHitRatio < 0.2 && total > 20) {
    recs.push(
      draftToRecommendation({
        title: "Increase cache hit ratio",
        description: `Cache hit ratio is only ${(findings.cacheHitRatio * 100).toFixed(1)}%. Expand cache keys or TTLs.`,
        category: "cache",
        impact: "medium",
        confidence: 0.55,
        risk: "low",
        effort: "small",
      }),
    );
  }

  return {
    id: newId("analysis"),
    analyzer: "workflows",
    ranAt: nowMs(),
    findings,
    recommendations: recs,
  };
}

function groupBy<T, K>(list: T[], key: (item: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const item of list) {
    const k = key(item);
    const bucket = map.get(k) ?? [];
    bucket.push(item);
    map.set(k, bucket);
  }
  return map;
}
