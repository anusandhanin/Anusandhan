/**
 * Learning Orchestrator — the single entry point for capability launch,
 * resume, recommend, complete, cancel and recovery flows.
 *
 * Features never call each other. They call the orchestrator, which
 * looks up the target capability in the registry and delegates.
 */

import { learningCapabilityRegistry } from "./registry";
import { publishCapabilityEvent } from "./events";
import { CAPABILITY_EVENTS } from "./lifecycle";
import type { LearningLaunchPayload } from "./launch-contract";
import type { LearningContext } from "./context";
import type {
  CapabilityId,
  CapabilityRecommendation,
} from "./capability";

function stamp(payload: LearningLaunchPayload): LearningLaunchPayload {
  return { ...payload, issuedAt: payload.issuedAt ?? Date.now() };
}

export async function launchCapability(
  payload: LearningLaunchPayload,
): Promise<boolean> {
  const cap = learningCapabilityRegistry.get(payload.capability);
  if (!cap) return false;
  const stamped = stamp(payload);
  await cap.launch(stamped);
  publishCapabilityEvent({
    name: CAPABILITY_EVENTS.Started,
    capability: cap.id,
    intent: stamped.intent,
    source: stamped.source,
    at: new Date().toISOString(),
    metadata: { recommendationId: stamped.recommendationId },
  });
  return true;
}

export async function resumeCapability(
  payload: LearningLaunchPayload,
): Promise<boolean> {
  const cap = learningCapabilityRegistry.get(payload.capability);
  if (!cap) return false;
  const stamped = stamp(payload);
  if (cap.resume) await cap.resume(stamped);
  else await cap.launch(stamped);
  publishCapabilityEvent({
    name: CAPABILITY_EVENTS.Resumed,
    capability: cap.id,
    intent: stamped.intent,
    source: stamped.source,
    at: new Date().toISOString(),
  });
  return true;
}

export function completeCapability(
  capabilityId: CapabilityId,
  metadata?: Record<string, unknown>,
): void {
  publishCapabilityEvent({
    name: CAPABILITY_EVENTS.Completed,
    capability: capabilityId,
    at: new Date().toISOString(),
    metadata,
  });
}

export function cancelCapability(
  capabilityId: CapabilityId,
  metadata?: Record<string, unknown>,
): void {
  publishCapabilityEvent({
    name: CAPABILITY_EVENTS.Abandoned,
    capability: capabilityId,
    at: new Date().toISOString(),
    metadata,
  });
}

export function scheduleCapability(
  payload: LearningLaunchPayload,
  when: Date,
): void {
  publishCapabilityEvent({
    name: CAPABILITY_EVENTS.Scheduled,
    capability: payload.capability,
    intent: payload.intent,
    source: payload.source,
    at: new Date().toISOString(),
    metadata: { scheduledFor: when.toISOString() },
  });
}

/**
 * Ask every registered capability to contribute recommendations for the
 * given context. Results are ranked by capability.recommendationPriority
 * then per-recommendation priority.
 */
export async function recommendCapabilities(
  ctx: LearningContext,
  opts?: { limit?: number; only?: CapabilityId[] },
): Promise<CapabilityRecommendation[]> {
  const caps = learningCapabilityRegistry
    .listEnabled()
    .filter((c) => (opts?.only ? opts.only.includes(c.id) : true))
    .filter((c) => (c.permissions ? c.permissions(ctx) : true));

  const buckets = await Promise.all(
    caps.map(async (c) => {
      if (!c.recommend) return [];
      try {
        const recs = await c.recommend(ctx);
        const boost = c.recommendationPriority ?? 0;
        return recs.map((r) => ({ ...r, priority: r.priority + boost * 0.01 }));
      } catch {
        return [];
      }
    }),
  );

  const flat = buckets.flat().sort((a, b) => b.priority - a.priority);
  return typeof opts?.limit === "number" ? flat.slice(0, opts.limit) : flat;
}

/** Best single next capability — thin wrapper around recommendCapabilities. */
export async function nextBestCapability(
  ctx: LearningContext,
): Promise<CapabilityRecommendation | null> {
  const [top] = await recommendCapabilities(ctx, { limit: 1 });
  return top ?? null;
}
