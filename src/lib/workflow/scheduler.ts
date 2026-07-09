import type { Scheduler } from "./contracts";
import type { Scheduled } from "./types";

class InMemoryScheduler implements Scheduler {
  private items: Scheduled[] = [];

  async schedule(entry: Scheduled) {
    this.items.push({ ...entry });
  }
  async due(now = new Date()) {
    const nowMs = now.getTime();
    const due = this.items.filter((i) => Date.parse(i.run_at) <= nowMs);
    this.items = this.items.filter((i) => Date.parse(i.run_at) > nowMs);
    // Priority ordering: critical > high > normal > low
    const rank: Record<string, number> = { critical: 0, high: 1, normal: 2, low: 3 };
    return due.sort((a, b) => rank[a.priority] - rank[b.priority]);
  }
  async cancel(execution_id: string) {
    this.items = this.items.filter((i) => i.execution_id !== execution_id);
  }
  async list() {
    return this.items.map((i) => ({ ...i }));
  }
}

export const scheduler: Scheduler = new InMemoryScheduler();
export { InMemoryScheduler };
