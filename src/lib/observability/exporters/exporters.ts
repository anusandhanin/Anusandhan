import type { ExporterName, MetricPoint, ObservabilityEvent, Span } from "../types";

/**
 * Exporter surface — each exporter converts observability payloads to its
 * wire format. The default in-process pipeline no-ops so nothing leaks
 * unless explicitly configured with an endpoint.
 */
export interface Exporter {
  readonly name: ExporterName;
  exportMetrics(metrics: MetricPoint[]): Promise<void>;
  exportEvents(events: ObservabilityEvent[]): Promise<void>;
  exportSpans(spans: Span[]): Promise<void>;
}

export class NoopExporter implements Exporter {
  constructor(public readonly name: ExporterName) {}
  async exportMetrics() {}
  async exportEvents() {}
  async exportSpans() {}
}

export function createExporter(name: ExporterName): Exporter {
  return new NoopExporter(name);
}

export class ExporterRegistry {
  private exporters = new Map<ExporterName, Exporter>();
  register(exp: Exporter) {
    this.exporters.set(exp.name, exp);
  }
  list() {
    return [...this.exporters.values()];
  }
  async flush(payload: {
    metrics?: MetricPoint[];
    events?: ObservabilityEvent[];
    spans?: Span[];
  }) {
    await Promise.all(
      [...this.exporters.values()].map(async (e) => {
        if (payload.metrics?.length) await e.exportMetrics(payload.metrics);
        if (payload.events?.length) await e.exportEvents(payload.events);
        if (payload.spans?.length) await e.exportSpans(payload.spans);
      }),
    );
  }
}
