/**
 * Targeting predicates (Prompt 21.7).
 */

import type { FlagEvaluationContext, FlagTargeting } from "./types";

export function matchesUser(t: FlagTargeting, ctx: FlagEvaluationContext): boolean {
  if (!t.userIds?.length) return false;
  return !!ctx.userId && t.userIds.includes(ctx.userId);
}

export function matchesRole(t: FlagTargeting, ctx: FlagEvaluationContext): boolean {
  if (!t.roles?.length) return false;
  return !!ctx.roles?.some((r) => t.roles!.includes(r));
}

export function matchesPlan(t: FlagTargeting, ctx: FlagEvaluationContext): boolean {
  if (!t.planIds?.length) return false;
  return !!ctx.planId && t.planIds.includes(ctx.planId);
}

export function matchesEnvironment(t: FlagTargeting, ctx: FlagEvaluationContext): boolean {
  if (!t.environments?.length) return false;
  return !!ctx.environment && t.environments.includes(ctx.environment);
}
