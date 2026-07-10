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
  const providerCostUsd = snap.providers.map((p) => ({
    provider: p.provider,
    usd: p.estimatedCostUsd,
  }));
  const modelCostUsd = snap.costs.perModel.map((m) => ({
    model: m.key,
    usd: m.estimatedCostUsd,
  }));
  return {
    generatedAt: new Date().toISOString(),
    windowSamples: snap.totals.requests,
    aiCostUsd: snap.totals.estimatedCostUsd,
    providerCostUsd,
    modelCostUsd,
    ocrRequests: 0,
    retrievalRequests: 0,
    storageObjects: 0,
    subscriptionsByPlan: [],
  };
}
