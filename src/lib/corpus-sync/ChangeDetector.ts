import { DiffEngine, type DiffEntry } from "./DiffEngine";
import type { ChangeEvent, ChangeType, EntityType } from "./types";

export interface DetectorInput {
  source: string;
  entityType: EntityType;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
}

const KIND_TO_CHANGE: Record<DiffEntry["kind"], ChangeType> = {
  added: "insert",
  removed: "delete",
  modified: "update",
  renamed: "rename",
  unchanged: "update",
};

export class ChangeDetector {
  detect(input: DetectorInput): ChangeEvent[] {
    const diffs = DiffEngine.objectDiff(input.before, input.after);
    const now = new Date().toISOString();
    return diffs
      .filter((d) => d.kind !== "unchanged")
      .map<ChangeEvent>((d) => ({
        id: crypto.randomUUID(),
        source: input.source,
        timestamp: now,
        entityType: input.entityType,
        entityId: d.path,
        changeType: KIND_TO_CHANGE[d.kind],
        before: d.before,
        after: d.after,
        confidence: d.similarity ?? (d.kind === "modified" ? 0.9 : 1),
        affectedResources: [],
        status: "detected",
        metadata: { similarity: d.similarity },
      }));
  }
}
