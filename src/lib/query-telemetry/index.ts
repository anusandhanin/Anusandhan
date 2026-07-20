/**
 * Query Telemetry V2 — public entry point.
 *
 * Import behind `import.meta.env.DEV` only:
 *
 *     if (import.meta.env.DEV) {
 *       import("@/lib/query-telemetry").then(m => m.attachTelemetry(queryClient));
 *     }
 */
export { attachTelemetry, getCurrentRoute } from "./collector";
export { subscribe } from "./events";
export {
  aggregateByKey,
  bandForCost,
  computeDbCost,
  computeHeatMap,
  computeOverview,
  computeRouteSummaries,
  computeWaterfall,
} from "./metrics";
export {
  getInvalidations,
  getRecords,
  getVisitedRoutes,
  resetTelemetry,
} from "./storage";
export type {
  CostBand,
  InvalidationEdge,
  OwnerFrame,
  PayloadInfo,
  QueryAggregate,
  TelemetryRecord,
} from "./types";
export type {
  HeatMap,
  OverviewMetrics,
  RouteSummary,
  WaterfallEntry,
} from "./metrics";
export { exportCSV, exportJSON, exportMarkdown } from "./export";
