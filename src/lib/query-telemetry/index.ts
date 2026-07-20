/**
 * Query Telemetry — public entry point.
 *
 * DEV-only. Import behind `import.meta.env.DEV`:
 *
 *     if (import.meta.env.DEV) {
 *       import("@/lib/query-telemetry").then(m => m.attachTelemetry(queryClient));
 *     }
 */

// V2 core -----------------------------------------------------------------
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

// V3 additive -------------------------------------------------------------
export {
  DEFAULT_BUDGETS,
  detectAllViolations,
  detectOverviewViolations,
  detectQueryViolations,
  detectRouteViolations,
  getBudgets,
  resetBudgets,
  setBudgets,
  violationsForKey,
  violationsForRoute,
} from "./budgets";
export type { Budgets, Violation, ViolationScope } from "./budgets";

export { computeRouteScores } from "./scoring";
export type { RouteScore, ScoreReason } from "./scoring";

export {
  beginSession,
  clearHistory,
  getCompareSet,
  getSessions,
  getTrendPoints,
  persistCurrentSession,
  snapshotCurrentSession,
} from "./history";
export type { CompareSet, SessionSnapshot, TrendPoint } from "./history";

export {
  detectRegressions,
  detectRouteRegressions,
  summarizeRegressions,
} from "./regression";
export type { Direction, RegressionRow, RouteRegression } from "./regression";

export { computeSuggestions, topOpportunities } from "./suggestions";
export type { Suggestion, SuggestionPriority } from "./suggestions";

export { fingerprintKey, formatFingerprint } from "./fingerprint";
export type { Fingerprint } from "./fingerprint";

export { computeLifecycle } from "./lifecycle";
export type { LifecycleEntry, LifecycleEvent } from "./lifecycle";

export { exportHTMLReport, exportPerformanceSummary } from "./html-report";

// Supabase fingerprinting (Phase 1–8) ------------------------------------
export {
  columnUsage,
  computeSupabaseOverview,
  computeSupabaseSuggestions,
  costliest,
  detectDuplicateOwners,
  detectNPlusOne,
  getSupabaseCalls,
  installSupabaseFingerprinting,
  largest,
  mostFrequent,
  resetSupabaseCalls,
  slowest,
  summarizeByFeature,
  summarizeByRoute,
  summarizeByTarget,
} from "./supabase-fingerprint";
export type {
  ColumnUsageFinding,
  DuplicateOwnerFinding,
  NPlusOneFinding,
  RouteDbSummary,
  SupabaseCall,
  SupabaseOp,
  SupabaseOverview,
  SupabaseSuggestion,
  TargetSummary,
} from "./supabase-fingerprint";

