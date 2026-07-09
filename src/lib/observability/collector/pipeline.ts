import { MemoryStore } from "../storage/memory-store";
import { MetricsRegistry } from "../metrics/registry";
import { Tracer } from "../tracing/tracer";
import { EventCollector } from "../events/collector";
import { Sampler, type SamplerConfig } from "../sampling/sampler";
import { AlertManager } from "../alerts/manager";
import { ReportBuilder } from "../reports/builder";
import { ExporterRegistry } from "../exporters/exporters";
import { DashboardRegistry } from "../dashboards/registry";
import { SearchIndex } from "../analytics/search";
import { DEFAULT_RETENTION } from "../retention/policy";
import type { RetentionPolicy } from "../types";

export interface ObservabilityConfig {
  environment?: string;
  version?: string;
  sampling?: SamplerConfig;
  retention?: RetentionPolicy;
  storageCapacity?: number;
}

export interface ObservabilityPlatform {
  store: MemoryStore;
  metrics: MetricsRegistry;
  tracer: Tracer;
  events: EventCollector;
  sampler: Sampler;
  alerts: AlertManager;
  reports: ReportBuilder;
  exporters: ExporterRegistry;
  dashboards: DashboardRegistry;
  search: SearchIndex;
  retention: RetentionPolicy;
  environment?: string;
  version?: string;
}

let _default: ObservabilityPlatform | null = null;

export function createObservability(
  config: ObservabilityConfig = {},
): ObservabilityPlatform {
  const store = new MemoryStore(config.storageCapacity ?? 100_000);
  return {
    store,
    metrics: new MetricsRegistry(store),
    tracer: new Tracer(store),
    events: new EventCollector(store),
    sampler: new Sampler(config.sampling ?? { strategy: "always" }),
    alerts: new AlertManager(store),
    reports: new ReportBuilder(store),
    exporters: new ExporterRegistry(),
    dashboards: new DashboardRegistry(),
    search: new SearchIndex(store),
    retention: config.retention ?? DEFAULT_RETENTION,
    environment: config.environment,
    version: config.version,
  };
}

/** Lazy default singleton — additive; nothing runs until first access. */
export function getObservability(): ObservabilityPlatform {
  if (!_default) _default = createObservability();
  return _default;
}
