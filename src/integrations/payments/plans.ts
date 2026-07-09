/**
 * Plan catalog (Prompt 21.5).
 *
 * Central source of truth for plans + entitlement grants. Adapters map
 * their provider-specific price IDs to these internal plan keys — the
 * rest of the app only sees `plan.id` and entitlement keys.
 */
import type { Plan } from "./types";

export const FREE_PLAN: Plan = {
  id: "free",
  name: "Free",
  tier: 0,
  isDefault: true,
  prices: [],
  entitlements: [
    { key: "ai.requests_per_day", limit: 50 },
    { key: "ocr.pages_per_month", limit: 25 },
    { key: "notes.max", limit: 100 },
    { key: "retrieval.hybrid", enabled: true },
    { key: "raman.pro_models", enabled: false },
    { key: "priority_support", enabled: false },
  ],
};

export const PRO_PLAN: Plan = {
  id: "pro",
  name: "Pro",
  tier: 10,
  prices: [],
  entitlements: [
    { key: "ai.requests_per_day", limit: 2_000 },
    { key: "ocr.pages_per_month", limit: 2_000 },
    { key: "notes.max", limit: 10_000 },
    { key: "retrieval.hybrid", enabled: true },
    { key: "raman.pro_models", enabled: true },
    { key: "priority_support", enabled: true },
  ],
};

export const TEAM_PLAN: Plan = {
  id: "team",
  name: "Team",
  tier: 20,
  prices: [],
  entitlements: [
    { key: "ai.requests_per_day", limit: 10_000 },
    { key: "ocr.pages_per_month", limit: 20_000 },
    { key: "notes.max", limit: 100_000 },
    { key: "retrieval.hybrid", enabled: true },
    { key: "raman.pro_models", enabled: true },
    { key: "priority_support", enabled: true },
  ],
};

const REGISTRY = new Map<string, Plan>([
  [FREE_PLAN.id, FREE_PLAN],
  [PRO_PLAN.id, PRO_PLAN],
  [TEAM_PLAN.id, TEAM_PLAN],
]);

export function getPlan(id: string): Plan | undefined {
  return REGISTRY.get(id);
}

export function getDefaultPlan(): Plan {
  for (const p of REGISTRY.values()) if (p.isDefault) return p;
  return FREE_PLAN;
}

export function listPlans(): Plan[] {
  return Array.from(REGISTRY.values()).sort((a, b) => a.tier - b.tier);
}

/** Register / override a plan at boot time (e.g. from a provider sync). */
export function registerPlan(plan: Plan) {
  REGISTRY.set(plan.id, plan);
}
