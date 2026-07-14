/**
 * Learning Capability Registry — single source of truth.
 *
 * Every learning feature registers itself here. Consumers (Home,
 * Classroom, Exam Hub, Planner, Raman, Search, Recommendations, ...)
 * never import features directly; they ask the registry.
 *
 * The registry is in-memory and idempotent by capability id so
 * hot-reload and repeated registration are safe.
 */

import type {
  CapabilityId,
  LearningCapability,
} from "./capability";
import { publishCapabilityEvent } from "./events";
import { CAPABILITY_EVENTS } from "./lifecycle";

class LearningCapabilityRegistry {
  private byId = new Map<CapabilityId, LearningCapability>();
  private listeners = new Set<(caps: LearningCapability[]) => void>();

  register(cap: LearningCapability): void {
    this.byId.set(cap.id, cap);
    publishCapabilityEvent({
      name: CAPABILITY_EVENTS.Registered,
      capability: cap.id,
      at: new Date().toISOString(),
    });
    this.notify();
  }

  unregister(id: CapabilityId): void {
    if (this.byId.delete(id)) this.notify();
  }

  get(id: CapabilityId): LearningCapability | undefined {
    return this.byId.get(id);
  }

  list(): LearningCapability[] {
    return Array.from(this.byId.values());
  }

  listEnabled(): LearningCapability[] {
    return this.list().filter((c) => !c.featureFlags || c.featureFlags());
  }

  listForWorkspace(workspace: LearningCapability["workspace"]): LearningCapability[] {
    return this.listEnabled().filter((c) => c.workspace === workspace);
  }

  listForEntryPoint(
    entry: NonNullable<LearningCapability["entryPoints"]>[number],
  ): LearningCapability[] {
    return this.listEnabled().filter((c) => c.entryPoints?.includes(entry));
  }

  subscribe(fn: (caps: LearningCapability[]) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify() {
    const snap = this.list();
    this.listeners.forEach((fn) => {
      try { fn(snap); } catch { /* isolate listener errors */ }
    });
  }
}

export const learningCapabilityRegistry = new LearningCapabilityRegistry();

export function registerLearningCapability(cap: LearningCapability): void {
  learningCapabilityRegistry.register(cap);
}
