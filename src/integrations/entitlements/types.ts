/**
 * Entitlements layer types (Prompt 21.5).
 *
 * The entitlement engine sits between the payments layer and the app.
 * Callers ask a boolean ("can this user do X?") or consume a quota
 * ("increment ai.requests_per_day by 1"). Provider details never leak.
 */

export interface UserEntitlementSnapshot {
  userId: string;
  planId: string;
  tier: number;
  entitlements: Record<
    string,
    { enabled?: boolean; limit?: number; used?: number }
  >;
  refreshedAt: number;
  source: "cache" | "resolver" | "default";
}

export interface EntitlementCheck {
  key: string;
  amount?: number; // for quotas — defaults to 1
}

export interface EntitlementDecision {
  allowed: boolean;
  reason?:
    | "granted"
    | "disabled"
    | "quota_exceeded"
    | "unknown_key"
    | "plan_missing";
  limit?: number;
  used?: number;
  remaining?: number;
}

/** Resolves the current plan for a user. Injected at startup. */
export type PlanResolver = (userId: string) => Promise<{
  planId: string;
}>;

/** Persists / reads quota usage counters. In-memory default is provided. */
export interface UsageStore {
  get(userId: string, key: string, period: string): Promise<number>;
  increment(
    userId: string,
    key: string,
    period: string,
    amount: number,
  ): Promise<number>;
  reset(userId: string, key: string, period: string): Promise<void>;
}
