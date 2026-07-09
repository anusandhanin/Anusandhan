/**
 * Raman AI Observability Platform
 *
 * Fully additive, in-process observability layer providing metrics, tracing,
 * events, alerts, reports, dashboards, sampling, retention, and exporters.
 *
 * Nothing here mutates existing modules. Import and call explicitly:
 *
 *   import { getObservability, METRIC } from "@/lib/observability";
 *   const obs = getObservability();
 *   obs.metrics.counter(METRIC.provider.success, 1, { provider: "gemini" });
 */

export * from "./types";
export { MemoryStore } from "./storage/memory-store";
export { MetricsRegistry, METRIC } from "./metrics/registry";
export { Tracer } from "./tracing/tracer";
export { EventCollector } from "./events/collector";
export { Sampler } from "./sampling/sampler";
export { AlertManager } from "./alerts/manager";
export { ReportBuilder } from "./reports/builder";
export {
  ExporterRegistry,
  NoopExporter,
  createExporter,
  type Exporter,
} from "./exporters/exporters";
export {
  DashboardRegistry,
  CANONICAL_DASHBOARDS,
  type Dashboard,
  type DashboardWidget,
  type ChartKind,
} from "./dashboards/registry";
export { SearchIndex, type SearchQuery } from "./analytics/search";
export { aggregate, type AggregatedBucket } from "./aggregation/aggregator";
export { DEFAULT_RETENTION, isExpired } from "./retention/policy";
export {
  createObservability,
  getObservability,
  type ObservabilityConfig,
  type ObservabilityPlatform,
} from "./collector/pipeline";
