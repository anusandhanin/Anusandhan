import type { ChangeEvent } from "./types";

export interface KGWriter {
  upsertNode(id: string, data: unknown): Promise<void>;
  removeNode(id: string): Promise<void>;
  upsertEdge(id: string, data: unknown): Promise<void>;
  removeEdge(id: string): Promise<void>;
}

export class InMemoryKGWriter implements KGWriter {
  nodes = new Map<string, unknown>();
  edges = new Map<string, unknown>();
  async upsertNode(id: string, data: unknown) { this.nodes.set(id, data); }
  async removeNode(id: string) { this.nodes.delete(id); }
  async upsertEdge(id: string, data: unknown) { this.edges.set(id, data); }
  async removeEdge(id: string) { this.edges.delete(id); }
}

export class KnowledgeGraphUpdater {
  constructor(private kg: KGWriter) {}

  async apply(event: ChangeEvent): Promise<boolean> {
    const isNode = event.entityType === "kg_node" ||
      ["concept", "topic", "chapter", "syllabus"].includes(event.entityType);
    const isEdge = event.entityType === "kg_edge";
    if (!isNode && !isEdge) return false;
    const removed = ["delete", "archive", "deprecate"].includes(event.changeType);
    if (isNode) {
      if (removed) await this.kg.removeNode(event.entityId);
      else await this.kg.upsertNode(event.entityId, event.after);
    } else if (isEdge) {
      if (removed) await this.kg.removeEdge(event.entityId);
      else await this.kg.upsertEdge(event.entityId, event.after);
    }
    return true;
  }
}
