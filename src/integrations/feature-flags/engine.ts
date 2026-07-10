/**
 * Feature flag engine (Prompt 21.7).
 */

import type { FlagDefinition, FlagEvaluation, FlagEvaluationContext } from "./types";
import { matchesEnvironment, matchesPlan, matchesRole, matchesUser } from "./targeting";
import { inRolloutBucket } from "./rollout";

const flags = new Map<string, FlagDefinition>();
const stats = { evaluations: 0, hits: 0, misses: 0 };

export function registerFlag(def: Omit<FlagDefinition, "updatedAt"> & { updatedAt?: string }): FlagDefinition {
  const full: FlagDefinition = { ...def, updatedAt: def.updatedAt ?? new Date().toISOString() };
  flags.set(full.key, full);
  return full;
}

export function updateFlag(key: string, patch: Partial<FlagDefinition>): FlagDefinition {
  const existing = flags.get(key);
  if (!existing) throw new Error(`unknown flag: ${key}`);
  const next: FlagDefinition = { ...existing, ...patch, key, updatedAt: new Date().toISOString() };
  flags.set(key, next);
  return next;
}

export function listFlags(): FlagDefinition[] {
  return [...flags.values()];
}

export function evaluate(key: string, ctx: FlagEvaluationContext = {}): FlagEvaluation {
  stats.evaluations += 1;
  const def = flags.get(key);
  if (!def) {
    stats.misses += 1;
    return { key, enabled: false, reason: "not_found" };
  }
  if (def.killSwitch) return { key, enabled: false, reason: "kill_switch" };
  if (!def.enabled) return { key, enabled: false, reason: "disabled" };
  const t = def.targeting ?? {};
  if (matchesUser(t, ctx)) return hit({ key, enabled: true, variant: def.defaultVariant, reason: "targeted" });
  if (matchesRole(t, ctx)) return hit({ key, enabled: true, variant: def.defaultVariant, reason: "role" });
  if (matchesPlan(t, ctx)) return hit({ key, enabled: true, variant: def.defaultVariant, reason: "plan" });
  if (matchesEnvironment(t, ctx)) return hit({ key, enabled: true, variant: def.defaultVariant, reason: "environment" });
  if (t.percentage !== undefined && ctx.userId) {
    return hit({
      key,
      enabled: inRolloutBucket(key, ctx.userId, t.percentage),
      variant: def.defaultVariant,
      reason: "percentage",
    });
  }
  return hit({ key, enabled: def.enabled, variant: def.defaultVariant, reason: "default" });
}

function hit(res: FlagEvaluation): FlagEvaluation {
  if (res.enabled) stats.hits += 1;
  return res;
}

export function isEnabled(key: string, ctx?: FlagEvaluationContext): boolean {
  return evaluate(key, ctx).enabled;
}

export function flagStats() {
  return { ...stats, count: flags.size };
}

export function __resetFlagsForTesting(): void {
  flags.clear();
  stats.evaluations = 0;
  stats.hits = 0;
  stats.misses = 0;
}
