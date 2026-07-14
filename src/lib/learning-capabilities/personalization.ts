/**
 * Unified personalization surface for the Learning Capability Registry.
 *
 * Capabilities MAY still ship their own richer personalization (e.g.
 * mock-tests/personalization.ts), but this module is the single entry
 * point when a consumer wants a normalized snapshot to reason across
 * every capability.
 *
 * Additive: existing modules keep working; this just aggregates them.
 */

import { learningCapabilityRegistry } from "./registry";
import type { LearningContext } from "./context";
import type { CapabilityAnalyticsSnapshot, CapabilityId } from "./capability";

export interface PersonalizationSnapshot {
  attempts: number;
  accuracyPct?: number;
  masteryPct?: number;
  retentionPct?: number;
  confidencePct?: number;
  perCapability: Record<string, CapabilityAnalyticsSnapshot>;
  weakCapabilities: CapabilityId[];
  strongCapabilities: CapabilityId[];
}

export async function computeUnifiedPersonalization(
  ctx: LearningContext,
): Promise<PersonalizationSnapshot> {
  const caps = learningCapabilityRegistry.listEnabled();
  const snaps = await Promise.all(
    caps.map(async (c) => {
      if (!c.analytics) return null;
      try { return await c.analytics(ctx); } catch { return null; }
    }),
  );
  const perCapability: Record<string, CapabilityAnalyticsSnapshot> = {};
  let attempts = 0;
  let accSum = 0, accN = 0;
  let masSum = 0, masN = 0;
  let retSum = 0, retN = 0;
  let confSum = 0, confN = 0;
  for (const s of snaps) {
    if (!s) continue;
    perCapability[s.capability] = s;
    attempts += s.attempts ?? 0;
    if (s.accuracyPct != null) { accSum += s.accuracyPct; accN++; }
    if (s.masteryPct != null) { masSum += s.masteryPct; masN++; }
    if (s.retentionPct != null) { retSum += s.retentionPct; retN++; }
    if (s.confidencePct != null) { confSum += s.confidencePct; confN++; }
  }
  const ranked = Object.values(perCapability)
    .filter((s) => s.masteryPct != null || s.accuracyPct != null)
    .sort((a, b) => (a.masteryPct ?? a.accuracyPct ?? 0) - (b.masteryPct ?? b.accuracyPct ?? 0));
  return {
    attempts,
    accuracyPct: accN ? Math.round(accSum / accN) : undefined,
    masteryPct: masN ? Math.round(masSum / masN) : undefined,
    retentionPct: retN ? Math.round(retSum / retN) : undefined,
    confidencePct: confN ? Math.round(confSum / confN) : undefined,
    perCapability,
    weakCapabilities: ranked.slice(0, 3).map((s) => s.capability),
    strongCapabilities: ranked.slice(-3).reverse().map((s) => s.capability),
  };
}
