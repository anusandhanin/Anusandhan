import type { EventBus, EventFilter } from "./contracts";
import type { EventRecord } from "./types";
import { eventStore } from "./event-store";

type Subscriber = {
  name: string;
  handler: (e: EventRecord) => Promise<void> | void;
  filter?: EventFilter;
};

class InMemoryEventBus implements EventBus {
  private subs: Subscriber[] = [];

  async publish(event: EventRecord) {
    await eventStore.append(event);
    await this.dispatch(event);
  }

  async broadcast(event: EventRecord) {
    await this.publish({ ...event });
  }

  subscribe(name: string, handler: Subscriber["handler"], filter?: EventFilter) {
    const sub: Subscriber = { name, handler, filter };
    this.subs.push(sub);
    return () => {
      this.subs = this.subs.filter((s) => s !== sub);
    };
  }

  async replay(filter?: EventFilter) {
    const list = await eventStore.list();
    const target = filter ? list.filter(filter) : list;
    for (const e of target) {
      await this.dispatch({ ...e, status: "replayed" });
    }
    return target.length;
  }

  private async dispatch(event: EventRecord) {
    const ordered = [...this.subs].sort(() => 0);
    for (const s of ordered) {
      if (s.filter && !s.filter(event)) continue;
      try {
        await s.handler(event);
      } catch {
        // consumer failures do not break the bus
      }
    }
  }
}

export const eventBus: EventBus = new InMemoryEventBus();
export { InMemoryEventBus };
