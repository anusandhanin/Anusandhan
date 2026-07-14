/**
 * Capability Effectiveness — evaluates a capability by aggregating
 * observations attributed to it. Capabilities are only compared as
 * contributors within journeys, never in isolation.
 */

import type { CapabilityEffectiveness } from "./types";
import { getCapabilityObservationIds, listObservations } from "./store";
import { scoreFromObservations } from "./scoring";
import type { CapabilityId } from "@/lib/learning-capabilities";

export function capabilityEffectiveness(
  userId: string, capability: CapabilityId,
): CapabilityEffectiveness | null {
  const ids = new Set(getCapabilityObservationIds(userId, capability));
  const obs = listObservations(userId).filter((o) => ids.has(o.id));
  if (!obs.length) return null;
  const score = scoreFromObservations(obs);
  return {
    capability,
    contributions: obs.length,
    averageContribution: score.components,
    score,
  };
}

export function allCapabilityEffectiveness(userId: string): CapabilityEffectiveness[] {
  const buckets = new Map<CapabilityId, boolean>();
  for (const o of listObservations(userId)) if (o.capability) buckets.set(o.capability, true);
  return Array.from(buckets.keys())
    .map((c) => capabilityEffectiveness(userId, c))
    .filter((v): v is CapabilityEffectiveness => Boolean(v));
}
