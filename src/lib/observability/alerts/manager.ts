import type { AlertFiring, AlertRule, MetricPoint } from "../types";
import type { MemoryStore } from "../storage/memory-store";

export class AlertManager {
  private rules = new Map<string, AlertRule>();
  private firings: AlertFiring[] = [];
  private listeners = new Set<(f: AlertFiring, rule: AlertRule) => void>();

  constructor(private store: MemoryStore) {}

  register(rule: AlertRule) {
    this.rules.set(rule.id, rule);
  }
  remove(id: string) {
    this.rules.delete(id);
  }
  list() {
    return [...this.rules.values()];
  }
  firingHistory() {
    return [...this.firings];
  }

  onFiring(fn: (f: AlertFiring, rule: AlertRule) => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  evaluate(now = Date.now()) {
    for (const rule of this.rules.values()) {
      if (!rule.enabled) continue;
      const since = now - rule.windowSeconds * 1000;
      const values = this.store
        .listMetrics(
          (m: MetricPoint) =>
            m.name === rule.metric && new Date(m.timestamp).getTime() >= since,
        )
        .map((m) => m.value);
      if (!values.length) continue;
      const avg = values.reduce((a, b) => a + b, 0) / values.length;
      if (this.compare(avg, rule.operator, rule.threshold)) {
        const firing: AlertFiring = {
          ruleId: rule.id,
          firedAt: new Date(now).toISOString(),
          value: avg,
          severity: rule.severity,
          message: `${rule.name}: ${rule.metric} ${rule.operator} ${rule.threshold} (avg=${avg.toFixed(3)})`,
        };
        this.firings.push(firing);
        for (const l of this.listeners) {
          try {
            l(firing, rule);
          } catch {
            /* ignore */
          }
        }
      }
    }
  }

  private compare(v: number, op: AlertRule["operator"], t: number) {
    switch (op) {
      case ">": return v > t;
      case "<": return v < t;
      case ">=": return v >= t;
      case "<=": return v <= t;
      case "==": return v === t;
      case "!=": return v !== t;
    }
  }
}
