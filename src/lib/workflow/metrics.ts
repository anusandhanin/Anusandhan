import type { MetricsCollector } from "./contracts";
import type { MetricsSnapshot } from "./types";
import { workflowStore } from "./workflow-store";
import { eventStore } from "./event-store";
import { scheduler } from "./scheduler";

class InMemoryMetrics implements MetricsCollector {
  private counters = new Map<string, number>();
  private timings = new Map<string, number[]>();

  incr(name: string, value = 1) {
    this.counters.set(name, (this.counters.get(name) ?? 0) + value);
  }
  timing(name: string, ms: number) {
    const arr = this.timings.get(name) ?? [];
    arr.push(ms);
    this.timings.set(name, arr);
  }
  async snapshot(): Promise<MetricsSnapshot> {
    const execs = await workflowStore.list();
    const events = await eventStore.list();
    const sched = await scheduler.list();
    const completed = execs.filter((e) => e.status === "completed").length;
    const failed = execs.filter((e) => e.status === "failed").length;
    const dl = execs.filter((e) => e.status === "dead_letter").length;
    const running = execs.filter((e) => e.status === "running").length;
    const durations = execs
      .map((e) => e.duration_ms ?? 0)
      .filter((n) => n > 0);
    const avg = durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : 0;
    return {
      taken_at: new Date().toISOString(),
      workflows: {
        total: execs.length,
        running,
        completed,
        failed,
        dead_letter: dl,
        avg_duration_ms: avg,
        success_rate: execs.length ? completed / execs.length : 0,
      },
      events: {
        total: events.length,
        delivered: events.filter((e) => e.status === "delivered").length,
        failed: events.filter((e) => e.status === "failed").length,
        dead_letter: events.filter((e) => e.status === "dead_letter").length,
      },
      queue: { depth: sched.length, scheduled: sched.length },
    };
  }
}

export const metrics: MetricsCollector = new InMemoryMetrics();
export { InMemoryMetrics };
