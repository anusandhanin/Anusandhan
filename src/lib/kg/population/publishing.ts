import type { KGEntity } from "../types";
import type { KnowledgeGraph } from "../graph/knowledge-graph";

export type PublishState =
  | "imported" | "extracted" | "validated" | "evaluated"
  | "approved" | "published" | "indexed" | "available";

export interface PublishRecord {
  entityId: string;
  state: PublishState;
  reasons: string[];
  updatedAt: string;
}

/** Publishing workflow that reuses graph + evaluation results already produced by the engine. */
export class PublishingWorkflow {
  private state = new Map<string, PublishRecord>();

  transition(entity: KGEntity, to: PublishState, reason?: string) {
    const rec: PublishRecord = this.state.get(entity.id) ?? {
      entityId: entity.id, state: "imported", reasons: [], updatedAt: new Date().toISOString(),
    };
    rec.state = to;
    if (reason) rec.reasons.push(reason);
    rec.updatedAt = new Date().toISOString();
    this.state.set(entity.id, rec);
    return rec;
  }

  markAvailable(entity: KGEntity) { return this.transition(entity, "available"); }
  get(id: string) { return this.state.get(id); }
  all() { return [...this.state.values()]; }

  publishReady(graph: KnowledgeGraph, minQuality: number, requireManual: (e: KGEntity) => boolean = () => false) {
    const published: string[] = [];
    for (const e of graph.allEntities()) {
      if (e.qualityScore < minQuality || e.confidenceScore < minQuality) {
        this.transition(e, "evaluated", "below-threshold"); continue;
      }
      if (requireManual(e)) { this.transition(e, "evaluated", "awaiting-manual-approval"); continue; }
      this.transition(e, "approved");
      this.transition(e, "published");
      this.transition(e, "indexed");
      this.transition(e, "available");
      published.push(e.id);
    }
    return published;
  }
}
