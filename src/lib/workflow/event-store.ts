import type { EventRecord, EventStatus } from "./types";
import type { EventStore } from "./contracts";

class InMemoryEventStore implements EventStore {
  private events: EventRecord[] = [];

  async append(event: EventRecord) {
    // Immutable append
    this.events.push(Object.freeze({ ...event }));
  }

  async get(id: string) {
    return this.events.find((e) => e.id === id);
  }

  async list(filter?: {
    correlation_id?: string;
    workflow_id?: string;
    execution_id?: string;
    category?: string;
    from?: string;
    to?: string;
    status?: EventStatus;
  }) {
    return this.events.filter((e) => {
      if (filter?.correlation_id && e.correlation_id !== filter.correlation_id) return false;
      if (filter?.workflow_id && e.workflow_id !== filter.workflow_id) return false;
      if (filter?.execution_id && e.execution_id !== filter.execution_id) return false;
      if (filter?.category && e.category !== filter.category) return false;
      if (filter?.status && e.status !== filter.status) return false;
      if (filter?.from && e.timestamp < filter.from) return false;
      if (filter?.to && e.timestamp > filter.to) return false;
      return true;
    });
  }
}

export const eventStore: EventStore = new InMemoryEventStore();
export { InMemoryEventStore };
