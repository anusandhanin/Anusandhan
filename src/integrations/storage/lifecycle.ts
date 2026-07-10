/**
 * Lifecycle policies (Prompt 21.6).
 */

import type { LifecycleClass } from "./types";

export interface LifecyclePolicy {
  lifecycle: LifecycleClass;
  ttlMs?: number;
}

const DEFAULTS: Record<LifecycleClass, LifecyclePolicy> = {
  temporary: { lifecycle: "temporary", ttlMs: 24 * 60 * 60 * 1000 },
  permanent: { lifecycle: "permanent" },
  archived: { lifecycle: "archived" },
  deleted: { lifecycle: "deleted", ttlMs: 30 * 24 * 60 * 60 * 1000 },
};

const overrides = new Map<LifecycleClass, LifecyclePolicy>();

export function configureLifecycle(policy: LifecyclePolicy): void {
  overrides.set(policy.lifecycle, policy);
}

export function resolveLifecycle(lifecycle: LifecycleClass): LifecyclePolicy {
  return overrides.get(lifecycle) ?? DEFAULTS[lifecycle];
}

export function computeExpiresAt(lifecycle: LifecycleClass, from = Date.now()): string | undefined {
  const p = resolveLifecycle(lifecycle);
  return p.ttlMs ? new Date(from + p.ttlMs).toISOString() : undefined;
}
