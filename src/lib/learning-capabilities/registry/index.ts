/**
 * Registry infrastructure (V4).
 *
 * The registry is the ONLY place that knows the full set of capabilities.
 * Adapters (Phase 1) call `registerCapability()`. Every consumer
 * (Discovery, Search, Raman, Recommendations, Orchestration) reads from
 * `listCapabilities()` / `getCapability()`.
 *
 * No adapters are shipped here — this file is infrastructure only.
 */

import type { Capability, OwnerSurface } from "../model";

const REGISTRY = new Map<string, Capability>();
const listeners = new Set<() => void>();

export interface RegisterOptions {
  /** Overwrite if a capability with the same id already exists. */
  replace?: boolean;
}

export function registerCapability(
  capability: Capability,
  opts: RegisterOptions = {},
): void {
  if (!opts.replace && REGISTRY.has(capability.id)) {
    throw new Error(
      `[capabilities] Duplicate capability id "${capability.id}". ` +
        `Use { replace: true } to intentionally override.`,
    );
  }
  validate(capability);
  REGISTRY.set(capability.id, capability);
  listeners.forEach((l) => l());
}

export function getCapability(id: string): Capability | undefined {
  return REGISTRY.get(id);
}

export function listCapabilities(): Capability[] {
  return Array.from(REGISTRY.values());
}

export function capabilitiesBySurface(surface: OwnerSurface): Capability[] {
  return listCapabilities().filter((c) => c.ownerSurface === surface);
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Test-only: wipe the registry. */
export function __resetRegistry(): void {
  REGISTRY.clear();
}

function validate(c: Capability): void {
  if (!c.id || !/^[a-z][a-z0-9-]*$/.test(c.id)) {
    throw new Error(`[capabilities] Invalid id "${c.id}" — must be kebab-case.`);
  }
  if (!c.ownerSurface) {
    throw new Error(`[capabilities] "${c.id}" missing ownerSurface.`);
  }
  if (!c.entryRoutes || c.entryRoutes.length === 0) {
    throw new Error(`[capabilities] "${c.id}" must declare entryRoutes.`);
  }
  if (c.supportsSearch && c.searchKeywords.length === 0) {
    throw new Error(
      `[capabilities] "${c.id}" opts into search but has no searchKeywords.`,
    );
  }
  if (c.mergeTarget !== "self" && !c.mergeTarget) {
    throw new Error(`[capabilities] "${c.id}" missing mergeTarget.`);
  }
}
