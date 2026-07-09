import type { LearningEvent, LearningEventName } from "../shared/types";

type Handler = (event: LearningEvent) => void;

export class LearningEventBus {
  private handlers = new Map<LearningEventName | "*", Set<Handler>>();
  private log: LearningEvent[] = [];

  on(name: LearningEventName | "*", handler: Handler): () => void {
    const set = this.handlers.get(name) ?? new Set();
    set.add(handler);
    this.handlers.set(name, set);
    return () => set.delete(handler);
  }

  emit<T>(name: LearningEventName, payload: T): LearningEvent<T> {
    const event: LearningEvent<T> = {
      id: `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      timestamp: Date.now(),
      payload,
    };
    this.log.push(event);
    if (this.log.length > 5000) this.log.shift();
    for (const h of this.handlers.get(name) ?? []) h(event);
    for (const h of this.handlers.get("*") ?? []) h(event);
    return event;
  }

  recent(limit = 100): LearningEvent[] {
    return this.log.slice(-limit);
  }
}
