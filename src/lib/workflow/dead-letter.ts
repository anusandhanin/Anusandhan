import type { DeadLetterQueue } from "./contracts";
import type { DeadLetterEntry } from "./types";

class InMemoryDeadLetterQueue implements DeadLetterQueue {
  private items: (DeadLetterEntry & { id: string })[] = [];

  async add(entry: DeadLetterEntry) {
    const id = entry.execution_id ?? entry.event_id ?? `dl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    this.items.push({ ...entry, id });
  }
  async list() {
    return this.items.map((i) => ({ ...i }));
  }
  async remove(id: string) {
    this.items = this.items.filter((i) => i.id !== id);
  }
  async replay(id: string) {
    // Replay hook — consumers subscribe via event-bus to react.
    const found = this.items.find((i) => i.id === id);
    if (!found) return;
    // Left as extension point.
  }
  async drain() {
    const snapshot = this.items.map((i) => ({ ...i }));
    this.items = [];
    return snapshot;
  }
}

export const deadLetterQueue: DeadLetterQueue = new InMemoryDeadLetterQueue();
export { InMemoryDeadLetterQueue };
