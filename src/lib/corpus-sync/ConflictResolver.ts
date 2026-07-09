import type { ChangeEvent } from "./types";

export interface ConflictContext {
  incoming: ChangeEvent;
  existing: ChangeEvent[];
  sourceTrust: Record<string, number>;
}

export type ConflictResolution =
  | { action: "accept"; reason: string }
  | { action: "reject"; reason: string }
  | { action: "merge"; mergedAfter: unknown; reason: string }
  | { action: "escalate"; reason: string };

export class ConflictResolver {
  resolve(ctx: ConflictContext): ConflictResolution {
    const conflicts = ctx.existing.filter(
      (e) => e.entityId === ctx.incoming.entityId && e.status !== "rejected",
    );
    if (conflicts.length === 0) return { action: "accept", reason: "no conflict" };

    const incomingTrust = ctx.sourceTrust[ctx.incoming.source] ?? 0.5;
    const maxExistingTrust = Math.max(
      ...conflicts.map((c) => ctx.sourceTrust[c.source] ?? 0.5),
    );

    if (incomingTrust > maxExistingTrust + 0.15) {
      return { action: "accept", reason: "higher trust source overrides" };
    }
    if (incomingTrust + 0.15 < maxExistingTrust) {
      return { action: "reject", reason: "lower trust source" };
    }

    const canMerge =
      ctx.incoming.after &&
      typeof ctx.incoming.after === "object" &&
      conflicts.every(
        (c) => c.after && typeof c.after === "object" && !Array.isArray(c.after),
      );
    if (canMerge) {
      const merged = Object.assign(
        {},
        ...conflicts.map((c) => c.after as object),
        ctx.incoming.after as object,
      );
      return { action: "merge", mergedAfter: merged, reason: "compatible object merge" };
    }
    return { action: "escalate", reason: "unresolvable conflict, human required" };
  }
}
