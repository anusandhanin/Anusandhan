import type { MemoryStore } from "../storage/memory-store";
import { aggregate } from "../aggregation/aggregator";

export type ReportPeriod = "daily" | "weekly" | "monthly" | "quarterly" | "annual";
export type ReportFormat = "json" | "csv";

export interface Report {
  id: string;
  period: ReportPeriod;
  generatedAt: string;
  sections: Record<string, unknown>;
}

const PERIOD_MS: Record<ReportPeriod, number> = {
  daily: 24 * 60 * 60 * 1000,
  weekly: 7 * 24 * 60 * 60 * 1000,
  monthly: 30 * 24 * 60 * 60 * 1000,
  quarterly: 90 * 24 * 60 * 60 * 1000,
  annual: 365 * 24 * 60 * 60 * 1000,
};

export class ReportBuilder {
  constructor(private store: MemoryStore) {}

  build(period: ReportPeriod): Report {
    const since = Date.now() - PERIOD_MS[period];
    const metrics = this.store.listMetrics(
      (m) => new Date(m.timestamp).getTime() >= since,
    );
    const events = this.store.listEvents(
      (e) => new Date(e.timestamp).getTime() >= since,
    );
    const traces = this.store.listTraces();
    return {
      id: `report-${period}-${Date.now()}`,
      period,
      generatedAt: new Date().toISOString(),
      sections: {
        summary: {
          metricCount: metrics.length,
          eventCount: events.length,
          traceCount: traces.length,
        },
        aggregated: aggregate(metrics, PERIOD_MS[period] / 24),
        eventBreakdown: countBy(events, (e) => e.type),
      },
    };
  }

  export(report: Report, format: ReportFormat): string {
    if (format === "json") return JSON.stringify(report, null, 2);
    // minimal CSV of summary
    const rows: string[] = ["key,value"];
    const flat = flatten(report);
    for (const [k, v] of Object.entries(flat)) rows.push(`${k},${escapeCsv(v)}`);
    return rows.join("\n");
  }
}

function countBy<T>(arr: T[], key: (x: T) => string) {
  const out: Record<string, number> = {};
  for (const x of arr) {
    const k = key(x);
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

function flatten(obj: unknown, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      const key = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === "object") Object.assign(out, flatten(v, key));
      else out[key] = String(v);
    }
  } else {
    out[prefix] = String(obj);
  }
  return out;
}

function escapeCsv(v: string) {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}
