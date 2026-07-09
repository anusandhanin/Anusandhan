import type { ChangeEvent } from "./types";

export interface SearchIndex {
  upsert(id: string, doc: Record<string, unknown>): Promise<void>;
  remove(id: string): Promise<void>;
}

export class InMemorySearchIndex implements SearchIndex {
  private docs = new Map<string, Record<string, unknown>>();
  async upsert(id: string, doc: Record<string, unknown>) { this.docs.set(id, doc); }
  async remove(id: string) { this.docs.delete(id); }
  all() { return [...this.docs.entries()]; }
}

export class IndexUpdater {
  constructor(private index: SearchIndex) {}

  async apply(event: ChangeEvent): Promise<void> {
    if (["delete", "archive"].includes(event.changeType)) {
      await this.index.remove(event.entityId);
      return;
    }
    const doc = normalize(event.after);
    if (doc) await this.index.upsert(event.entityId, doc);
  }
}

function normalize(payload: unknown): Record<string, unknown> | null {
  if (payload && typeof payload === "object" && !Array.isArray(payload)) {
    return payload as Record<string, unknown>;
  }
  if (payload == null) return null;
  return { value: payload };
}
