import type { OptimizationAction, OptimizationContext, OptimizationResult } from "../types";
import { simulate } from "../simulation/simulator";

export type Applier = (action: OptimizationAction, ctx: OptimizationContext) => Promise<Partial<OptimizationResult>>;

/** Pluggable optimizer — subsystems register apply/rollback handlers. */
export class Optimizer {
  private appliers = new Map<OptimizationAction["kind"], Applier>();
  private history: OptimizationResult[] = [];

  register(kind: OptimizationAction["kind"], applier: Applier) {
    this.appliers.set(kind, applier);
  }

  async apply(action: OptimizationAction, ctx: OptimizationContext): Promise<OptimizationResult> {
    const applier = this.appliers.get(action.kind);
    const base: OptimizationResult = {
      id: `opt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      appliedAt: new Date().toISOString(),
      action,
      subsystem: ctx.subsystem,
      before: ctx.snapshot,
      status: "pending",
    };
    if (!applier) {
      const noop: OptimizationResult = { ...base, status: "applied", reason: "no-op (no applier registered)" };
      this.history.push(noop);
      return noop;
    }
    try {
      const patch = await applier(action, ctx);
      const result: OptimizationResult = { ...base, status: "applied", ...patch };
      this.history.push(result);
      return result;
    } catch (err) {
      const failed: OptimizationResult = {
        ...base,
        status: "failed",
        reason: err instanceof Error ? err.message : String(err),
      };
      this.history.push(failed);
      return failed;
    }
  }

  rollback(id: string, reason: string): OptimizationResult | undefined {
    const idx = this.history.findIndex((h) => h.id === id);
    if (idx < 0) return undefined;
    const updated: OptimizationResult = { ...this.history[idx], status: "rolled-back", reason };
    this.history[idx] = updated;
    return updated;
  }

  dryRun(action: OptimizationAction) {
    return simulate(action);
  }

  listHistory() {
    return [...this.history];
  }
}
