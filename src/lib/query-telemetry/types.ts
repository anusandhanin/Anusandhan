/**
 * Query Telemetry V2 — shared types.
 *
 * DEV-only observability. Everything in this folder is imported behind an
 * `import.meta.env.DEV` branch so Vite tree-shakes the whole module out of
 * production bundles.
 */

export type QueryStatus = "pending" | "success" | "error";

export type CostBand = "very-low" | "low" | "medium" | "high" | "very-high";

export interface OwnerFrame {
  /** Best-effort hook name resolved from stack (e.g. `useStudentIntelligence`). */
  hook?: string;
  /** Best-effort component name resolved from stack (e.g. `DashboardHero`). */
  component?: string;
  /** Provider component from stack (e.g. `DashboardProvider`). */
  provider?: string;
  /** Route pathname at fetch time. */
  route: string;
  /** Feature bucket derived from key/route prefix. */
  feature: string;
  /** Raw stack for advanced inspection. */
  raw?: string;
}

export interface PayloadInfo {
  bytes: number;
  kb: number;
  mb: number;
  rows: number;
  /** Compression ratio if response.encoded/bytes ratio is known. */
  compressionRatio?: number;
}

export interface TelemetryRecord {
  id: string;
  key: string;
  keyArr: unknown[];
  status: QueryStatus;
  startedAt: number;
  finishedAt?: number;
  durationMs?: number;
  retries: number;
  fromCache: boolean;
  networkRequest: boolean;
  responseStatus?: number;
  owner: OwnerFrame;
  payload?: PayloadInfo;
  dbCost?: number;
  dbCostBand?: CostBand;
  invalidatedBy?: string;
}

export interface InvalidationEdge {
  at: number;
  key: string;
  source: string;
  mutation?: string;
  affectedRoutes: string[];
}

export interface QueryAggregate {
  key: string;
  feature: string;
  totalCalls: number;
  network: number;
  cacheHits: number;
  retries: number;
  totalDurationMs: number;
  avgDurationMs: number;
  maxDurationMs: number;
  totalBytes: number;
  avgBytes: number;
  totalRows: number;
  dbCost: number;
  owners: Set<string>;
  hooks: Set<string>;
  routes: Set<string>;
  refetches: number;
  invalidations: number;
  errors: number;
}
