/**
 * Entitlement engine (Prompt 21.5).
 *
 * Resolves the current user's plan → snapshots grants + usage → answers
 * boolean checks and quota consumption. Provider-agnostic; deterministic.
 */
import { getDefaultPlan, getPlan } from "@/integrations/payments";
import type { EntitlementGrant } from "@/integrations/payments";
import {
  cacheSnapshot,
  getCachedSnapshot,
  memoryUsageStore,
} from "./store";
import type {
  EntitlementCheck,
  EntitlementDecision,
  PlanResolver,
  UsageStore,
  UserEntitlementSnapshot,
} from "./types";

let resolver: PlanResolver | null = null;
let store: UsageStore = memoryUsageStore;

export function registerPlanResolver(r: PlanResolver) {
  resolver = r;
}

export function registerUsageStore(s: UsageStore) {
  store = s;
}

function currentPeriodForKey(key: string): string {
  const now = new Date();
  if (key.endsWith("_per_day")) return now.toISOString().slice(0, 10); // YYYY-MM-DD
  if (key.endsWith("_per_month")) return now.toISOString().slice(0, 7); // YYYY-MM
  return "lifetime";
}

function toGrantMap(grants: EntitlementGrant[]) {
  const map: UserEntitlementSnapshot["entitlements"] = {};
  for (const g of grants) {
    map[g.key] = { enabled: g.enabled, limit: g.limit };
  }
  return map;
}

export async function getEntitlements(userId: string): Promise<UserEntitlementSnapshot> {
  const cached = getCachedSnapshot(userId);
  if (cached) return cached;

  let planId: string;
  let source: UserEntitlementSnapshot["source"] = "resolver";
  if (resolver) {
    try {
      planId = (await resolver(userId)).planId;
    } catch {
      planId = getDefaultPlan().id;
      source = "default";
    }
  } else {
    planId = getDefaultPlan().id;
    source = "default";
  }

  const plan = getPlan(planId) ?? getDefaultPlan();
  const snapshot: UserEntitlementSnapshot = {
    userId,
    planId: plan.id,
    tier: plan.tier,
    entitlements: toGrantMap(plan.entitlements),
    refreshedAt: Date.now(),
    source,
  };
  cacheSnapshot(snapshot);
  return snapshot;
}

export async function checkEntitlement(
  userId: string,
  check: EntitlementCheck,
): Promise<EntitlementDecision> {
  const snap = await getEntitlements(userId);
  const grant = snap.entitlements[check.key];
  if (!grant) return { allowed: false, reason: "unknown_key" };

  if (grant.enabled === false) return { allowed: false, reason: "disabled" };

  if (typeof grant.limit === "number") {
    const period = currentPeriodForKey(check.key);
    const used = await store.get(userId, check.key, period);
    const amount = check.amount ?? 1;
    const wouldBe = used + amount;
    if (wouldBe > grant.limit) {
      return {
        allowed: false,
        reason: "quota_exceeded",
        limit: grant.limit,
        used,
        remaining: Math.max(0, grant.limit - used),
      };
    }
    return {
      allowed: true,
      reason: "granted",
      limit: grant.limit,
      used,
      remaining: grant.limit - used,
    };
  }

  return { allowed: grant.enabled !== undefined ? grant.enabled : true, reason: "granted" };
}

/** Consumes quota; returns the decision *before* consumption succeeded. */
export async function consumeEntitlement(
  userId: string,
  check: EntitlementCheck,
): Promise<EntitlementDecision> {
  const decision = await checkEntitlement(userId, check);
  if (!decision.allowed) return decision;
  const snap = await getEntitlements(userId);
  const grant = snap.entitlements[check.key];
  if (grant && typeof grant.limit === "number") {
    const period = currentPeriodForKey(check.key);
    const amount = check.amount ?? 1;
    const nextUsed = await store.increment(userId, check.key, period, amount);
    return {
      ...decision,
      used: nextUsed,
      remaining: Math.max(0, grant.limit - nextUsed),
    };
  }
  return decision;
}

export async function requireEntitlement(
  userId: string,
  check: EntitlementCheck,
): Promise<void> {
  const decision = await checkEntitlement(userId, check);
  if (!decision.allowed) {
    const suffix =
      decision.reason === "quota_exceeded"
        ? ` (used ${decision.used}/${decision.limit})`
        : "";
    const err = new Error(`entitlement denied: ${check.key} — ${decision.reason}${suffix}`);
    (err as Error & { code?: string }).code = "entitlement_denied";
    throw err;
  }
}
