/**
 * Monitoring integration barrel (Prompt 21.2).
 *
 * Public surface for observability. Existing `MonitoringProvider` interface
 * is kept for back-compat with the P21.1 scaffold; new modules add the
 * production observability layer.
 */

export interface MonitoringProvider {
  id: string;
  gauge(name: string, value: number, tags?: Record<string, string>): void;
  increment(name: string, value?: number, tags?: Record<string, string>): void;
  timing(name: string, ms: number, tags?: Record<string, string>): void;
}

export const monitoringNotImplemented = () => {
  throw new Error("Monitoring integration not implemented yet");
};

export * from "./types";
export {
  recordAIEvent,
  recordRequestLatency,
  recordError,
  getMetricsSnapshot,
  __resetMetricsForTesting,
} from "./metrics";
export {
  startTrace,
  estimateCost,
  recordAI,
  noteErrorCategory,
  type Trace,
  type TraceStage,
} from "./telemetry";
export {
  registerHealthCheck,
  runAllHealthChecks,
  type HealthCheck,
} from "./health";
export {
  getObservabilitySnapshot,
  type ObservabilitySnapshot,
} from "./diagnostics";
