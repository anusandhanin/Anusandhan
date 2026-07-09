import type { SyncEvent, SyncEventName } from "./types";

type Handler = (event: SyncEvent) => void | Promise<void>;

export class SyncEventBus {
  private handlers = new Map<SyncEventName, Set<Handler>>();
  private log: SyncEvent[] = [];

  on(name: SyncEventName, handler: Handler): () => void {
    if (!this.handlers.has(name)) this.handlers.set(name, new Set());
    this.handlers.get(name)!.add(handler);
    return () => this.handlers.get(name)?.delete(handler);
  }

  async emit<T>(name: SyncEventName, payload: T): Promise<void> {
    const event: SyncEvent<T> = { name, at: new Date().toISOString(), payload };
    this.log.push(event as SyncEvent);
    const set = this.handlers.get(name);
    if (!set) return;
    await Promise.all([...set].map((h) => Promise.resolve(h(event as SyncEvent))));
  }

  history(): SyncEvent[] {
    return [...this.log];
  }
}
