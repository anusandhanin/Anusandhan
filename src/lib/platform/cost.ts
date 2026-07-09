/**
 * Cost governance — per-user/workflow/provider/model tracking + budgets + alerts.
 */
import { getConfig } from "./config";
import { fireAlert, ALERT_CODES } from "./alerts";

export type CostEvent = {
  user_id?: string;
  workflow_id?: string;
  agent?: string;
  provider?: string;
  model?: string;
  amount_usd: number;
  tokens?: number;
  timestamp: string;
};

const events: CostEvent[] = [];

export function recordCost(input: Omit<CostEvent, "timestamp"> & { timestamp?: string }) {
  const e: CostEvent = { timestamp: input.timestamp ?? new Date().toISOString(), ...input };
  events.push(e);
  void enforceBudgets(e);
  return e;
}

function sumSince(iso: string, filter?: (e: CostEvent) => boolean) {
  return events
    .filter((e) => e.timestamp >= iso && (!filter || filter(e)))
    .reduce((s, e) => s + e.amount_usd, 0);
}

export function costSummary() {
  const now = Date.now();
  const day = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const month = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();
  return {
    daily_usd: sumSince(day),
    monthly_usd: sumSince(month),
    per_provider: aggregate("provider"),
    per_model: aggregate("model"),
    per_user: aggregate("user_id"),
    per_agent: aggregate("agent"),
    per_workflow: aggregate("workflow_id"),
  };
}

function aggregate(dim: keyof CostEvent): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of events) {
    const k = String(e[dim] ?? "unknown");
    out[k] = (out[k] ?? 0) + e.amount_usd;
  }
  return out;
}

export function forecastMonthly(): number {
  const cfg = getConfig();
  const s = costSummary();
  return Math.max(s.monthly_usd, s.daily_usd * 30);
  void cfg;
}

async function enforceBudgets(e: CostEvent) {
  const cfg = getConfig();
  const s = costSummary();
  if (s.daily_usd > cfg.budgets.daily_cost_usd) {
    await fireAlert({
      code: ALERT_CODES.CostSpike,
      severity: "warning",
      message: `Daily cost budget exceeded: $${s.daily_usd.toFixed(2)} > $${cfg.budgets.daily_cost_usd}`,
      source: "cost",
      data: { latest: e },
    });
  }
  if (s.monthly_usd > cfg.budgets.monthly_cost_usd) {
    await fireAlert({
      code: `${ALERT_CODES.CostSpike}.monthly`,
      severity: "error",
      message: `Monthly cost budget exceeded: $${s.monthly_usd.toFixed(2)} > $${cfg.budgets.monthly_cost_usd}`,
      source: "cost",
    });
  }
  if (
    e.user_id &&
    (aggregate("user_id")[e.user_id] ?? 0) > cfg.budgets.per_user_daily_cost_usd
  ) {
    await fireAlert({
      code: `${ALERT_CODES.CostSpike}.user`,
      severity: "warning",
      message: `Per-user daily budget exceeded for ${e.user_id}`,
      source: "cost",
    });
  }
}
