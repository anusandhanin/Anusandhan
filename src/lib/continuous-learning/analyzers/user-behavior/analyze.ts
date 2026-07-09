import type { AnalysisResult, UserBehaviorSample } from "../../shared/types";
import { avg, draftToRecommendation, newId, nowMs } from "../../shared/util";

export interface UserBehaviorFindings {
  totalEvents: number;
  completionRate: number;
  avgSessionMs: number;
  dropoffWorkflows: Array<{ workflowId: string; dropoffRate: number }>;
  underusedFeatures: string[];
  frustrationEvents: number;
}

export function analyzeUserBehavior(samples: UserBehaviorSample[]): AnalysisResult<UserBehaviorFindings> {
  const total = samples.length;
  const completions = samples.filter((s) => s.succeeded === true).length;
  const attempts = samples.filter((s) => s.succeeded !== undefined).length;
  const completionRate = attempts ? completions / attempts : 0;
  const durations = samples.map((s) => s.durationMs ?? 0).filter(Boolean);
  const avgSessionMs = avg(durations);

  const byWorkflow = new Map<string, { started: number; completed: number }>();
  for (const s of samples) {
    if (!s.workflowId) continue;
    const bucket = byWorkflow.get(s.workflowId) ?? { started: 0, completed: 0 };
    if (s.event === "workflow.start") bucket.started++;
    if (s.event === "workflow.complete") bucket.completed++;
    byWorkflow.set(s.workflowId, bucket);
  }
  const dropoffWorkflows = [...byWorkflow.entries()]
    .filter(([, v]) => v.started >= 5)
    .map(([workflowId, v]) => ({ workflowId, dropoffRate: 1 - v.completed / v.started }))
    .filter((d) => d.dropoffRate >= 0.4)
    .sort((a, b) => b.dropoffRate - a.dropoffRate);

  const featureUsage = new Map<string, number>();
  for (const s of samples) featureUsage.set(s.event, (featureUsage.get(s.event) ?? 0) + 1);
  const median = median1(([...featureUsage.values()]));
  const underusedFeatures = [...featureUsage.entries()]
    .filter(([, count]) => count < median * 0.2)
    .map(([f]) => f);

  const frustrationEvents = samples.filter((s) =>
    /error|retry|frustrated|abandon/i.test(s.event),
  ).length;

  const findings: UserBehaviorFindings = {
    totalEvents: total,
    completionRate,
    avgSessionMs,
    dropoffWorkflows,
    underusedFeatures,
    frustrationEvents,
  };

  const recs = [];
  for (const drop of dropoffWorkflows.slice(0, 5)) {
    recs.push(
      draftToRecommendation({
        title: `Reduce dropoff in workflow ${drop.workflowId}`,
        description: `Workflow ${drop.workflowId} has a ${(drop.dropoffRate * 100).toFixed(1)}% dropoff. Investigate confusing steps, latency, or error prompts.`,
        category: "user-behavior",
        impact: drop.dropoffRate > 0.7 ? "high" : "medium",
        confidence: 0.7,
        risk: "low",
        effort: "medium",
        affectedWorkflows: [drop.workflowId],
        estimatedQualityGain: drop.dropoffRate,
      }),
    );
  }
  if (frustrationEvents > total * 0.05 && total > 20) {
    recs.push(
      draftToRecommendation({
        title: "Address elevated frustration signals",
        description: `Detected ${frustrationEvents} frustration events (>5% of activity). Review retry loops and error UX.`,
        category: "user-behavior",
        impact: "medium",
        confidence: 0.6,
        risk: "low",
        effort: "small",
      }),
    );
  }

  return {
    id: newId("analysis"),
    analyzer: "user-behavior",
    ranAt: nowMs(),
    findings,
    recommendations: recs,
  };
}

function median1(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
