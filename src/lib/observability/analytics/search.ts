import type { MemoryStore } from "../storage/memory-store";
import type { ObservabilityEvent, Span, Trace } from "../types";

export interface SearchQuery {
  text?: string;
  type?: ObservabilityEvent["type"];
  from?: string;
  to?: string;
  tags?: Record<string, string>;
}

export class SearchIndex {
  constructor(private store: MemoryStore) {}

  events(q: SearchQuery = {}): ObservabilityEvent[] {
    const from = q.from ? new Date(q.from).getTime() : -Infinity;
    const to = q.to ? new Date(q.to).getTime() : Infinity;
    return this.store.listEvents((e) => {
      const t = new Date(e.timestamp).getTime();
      if (t < from || t > to) return false;
      if (q.type && e.type !== q.type) return false;
      if (q.text) {
        const hay = JSON.stringify(e).toLowerCase();
        if (!hay.includes(q.text.toLowerCase())) return false;
      }
      if (q.tags) {
        for (const [k, v] of Object.entries(q.tags))
          if (e.tags?.[k] !== v) return false;
      }
      return true;
    });
  }

  traces(q: SearchQuery = {}): Trace[] {
    const from = q.from ? new Date(q.from).getTime() : -Infinity;
    const to = q.to ? new Date(q.to).getTime() : Infinity;
    return this.store.listTraces().filter((tr) => {
      const t = new Date(tr.startTime).getTime();
      if (t < from || t > to) return false;
      if (q.text) {
        const hay = JSON.stringify(tr).toLowerCase();
        if (!hay.includes(q.text.toLowerCase())) return false;
      }
      return true;
    });
  }

  spans(q: SearchQuery = {}): Span[] {
    return this.traces(q).flatMap((t) => t.spans);
  }
}
