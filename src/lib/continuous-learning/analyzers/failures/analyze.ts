import type { AnalysisResult, FailureSample } from "../../shared/types";
import { draftToRecommendation, newId, nowMs } from "../../shared/util";

export interface FailureFindings {
  totalFailures: number;
  byError: Record<string, number>;
  byProvider: Record<string, number>;
  chronicWorkflows: Array<{ workflowId: string; failures: number }>;
}

export function analyzeFailures(samples: FailureSample[]): AnalysisResult<FailureFindings> {
  const byError: Record<string, number> = {};
  const byProvider: Record<string, number> = {};
  const byWorkflow: Record<string, number> = {};
  for (const s of samples) {
    byError[s.errorCode] = (byError[s.errorCode] ?? 0) + 1;
    if (s.provider) byProvider[s.provider] = (byProvider[s.provider] ?? 0) + 1;
    if (s.workflowId) byWorkflow[s.workflowId] = (byWorkflow[s.workflowId] ?? 0) + 1;
  }
  const chronicWorkflows = Object.entries(byWorkflow)
    .filter(([, n]) => n >= 5)
    .map(([workflowId, failures]) => ({ workflowId, failures }))
    .sort((a, b) => b.failures - a.failures)
    .slice(0, 10);

  const recs = [];
  for (const [code, count] of Object.entries(byError).sort((a, b) => b[1] - a[1]).slice(0, 3)) {
    recs.push(
      draftToRecommendation({
        title: `Reduce "${code}" errors`,
        description: `${count} occurrences. Add retry backoff, validate inputs, or route around the failing provider.`,
        category: "failure",
        impact: count > 50 ? "high" : "medium",
        confidence: 0.65,
        risk: "low",
        effort: "small",
      }),
    );
  }
  for (const c of chronicWorkflows.slice(0, 3)) {
    recs.push(
      draftToRecommendation({
        title: `Stabilize chronic workflow ${c.workflowId}`,
        description: `${c.failures} failures. Add circuit breaker, retries with jitter, and health check.`,
        category: "failure",
        impact: "high",
        confidence: 0.7,
        risk: "medium",
        effort: "medium",
        affectedWorkflows: [c.workflowId],
      }),
    );
  }

  return {
    id: newId("analysis"),
    analyzer: "failures",
    ranAt: nowMs(),
    findings: { totalFailures: samples.length, byError, byProvider, chronicWorkflows },
    recommendations: recs,
  };
}
