import { getMetricsSnapshot } from "@/integrations/monitoring/metrics";

/**
 * Cost analytics aggregator (P21.8).
 *
 * Reuses the P21.2 in-memory telemetry — the same data that powers the
 * observability dashboards — and reshapes it for the admin cost view.
 * No provider billing APIs are called from here.
 */

export interface CostSummary {
  generatedAt: string;
  windowSamples: number;
  aiCostUsd: number;
  providerCostUsd: Array<{ provider: string; usd: number }>;
  modelCostUsd: Array<{ model: string; usd: number }>;
  ocrRequests: number;
  retrievalRequests: number;
  storageObjects: number;
  subscriptionsByPlan: Array<{ plan: string; count: number }>;
}

export function getCostSummary(): CostSummary {
  const snap = getMetricsSnapshot();
  const providers = snap.providers ?? [];
  const providerCostUsd = providers.map((p: { name?: string; provider?: string; costUsd?: number; estimatedCostUsd?: number }) => ({
    provider: (p.provider ?? p.name ?? "unknown") as string,
    usd: Number(p.costUsd ?? p.estimatedCostUsd ?? 0),
  }));
  const modelCostUsd = (snap.models ?? []).map((m: { model?: string; name?: string; costUsd?: number; estimatedCostUsd?: number }) => ({
    model: (m.model ?? m.name ?? "unknown") as string,
    usd: Number(m.costUsd ?? m.estimatedCostUsd ?? 0),
  }));
  return {
    generatedAt: new Date().toISOString(),
    windowSamples: snap.counters?.requests ?? 0,
    aiCostUsd: Number(snap.counters?.estimatedCostUsd ?? 0),
    providerCostUsd,
    modelCostUsd,
    ocrRequests: 0,
    retrievalRequests: 0,
    storageObjects: 0,
    subscriptionsByPlan: [],
  };
}
