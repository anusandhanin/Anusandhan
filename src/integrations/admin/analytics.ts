import { getObservabilitySnapshot } from "@/integrations/monitoring/diagnostics";
import { getCostSummary } from "./costs";
import { queryAudit } from "./audit";
import { validateSecrets } from "@/integrations/secrets/validation";
import { getBackupPlan } from "@/integrations/backups/planner";
import { getMaintenanceDiagnostics } from "@/integrations/maintenance/diagnostics";

/**
 * Cross-slice trend analytics (P21.8).
 */

export interface UsageTrend {
  label: string;
  value: number;
}

export interface AdminAnalytics {
  generatedAt: string;
  trends: {
    aiRequests: UsageTrend[];
    errorRate: number;
    estimatedMonthlyCostUsd: number;
  };
}

export function getAdminAnalytics(): AdminAnalytics {
  const cost = getCostSummary();
  return {
    generatedAt: new Date().toISOString(),
    trends: {
      aiRequests: cost.providerCostUsd.map((p) => ({ label: p.provider, value: p.usd })),
      errorRate: 0,
      estimatedMonthlyCostUsd: cost.aiCostUsd * 30,
    },
  };
}

export {
  getObservabilitySnapshot,
  getCostSummary,
  queryAudit,
  validateSecrets,
  getBackupPlan,
  getMaintenanceDiagnostics,
};
