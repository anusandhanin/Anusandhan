import type { ChangeEvent } from "./types";

export interface CorpusStore {
  get(entityId: string): Promise<unknown | undefined>;
  put(entityId: string, value: unknown): Promise<void>;
  delete(entityId: string): Promise<void>;
}

export class InMemoryCorpusStore implements CorpusStore {
  private data = new Map<string, unknown>();
  async get(id: string) { return this.data.get(id); }
  async put(id: string, value: unknown) { this.data.set(id, value); }
  async delete(id: string) { this.data.delete(id); }
  entries() { return [...this.data.entries()]; }
}

export class CorpusUpdater {
  constructor(private store: CorpusStore) {}

  async apply(event: ChangeEvent): Promise<void> {
    switch (event.changeType) {
      case "insert":
      case "update":
      case "merge":
      case "rename":
        await this.store.put(event.entityId, event.after);
        return;
      case "delete":
      case "archive":
      case "deprecate":
        await this.store.delete(event.entityId);
        return;
      case "split":
        if (event.after && Array.isArray(event.after)) {
          await this.store.delete(event.entityId);
          for (const piece of event.after as Array<{ id: string }>) {
            await this.store.put(piece.id, piece);
          }
        }
        return;
      case "reindex":
        return;
    }
  }

  async applyBatch(events: ChangeEvent[]): Promise<void> {
    for (const e of events) await this.apply(e);
  }
}
