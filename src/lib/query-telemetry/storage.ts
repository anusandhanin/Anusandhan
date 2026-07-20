/**
 * Ring-buffer storage. Bounded so long dev sessions never leak.
 */
import type { InvalidationEdge, TelemetryRecord } from "./types";

const MAX_RECORDS = 800;
const MAX_INVALIDATIONS = 300;

const records: TelemetryRecord[] = [];
const invalidations: InvalidationEdge[] = [];
const routesVisited: string[] = [];

export function pushRecord(r: TelemetryRecord): void {
  records.push(r);
  if (records.length > MAX_RECORDS) records.shift();
}

export function pushInvalidation(e: InvalidationEdge): void {
  invalidations.push(e);
  if (invalidations.length > MAX_INVALIDATIONS) invalidations.shift();
}

export function markRouteVisit(route: string): void {
  if (!routesVisited.includes(route)) routesVisited.push(route);
}

export function getRecords(): readonly TelemetryRecord[] {
  return records;
}

export function findPendingByKey(key: string): TelemetryRecord | undefined {
  for (let i = records.length - 1; i >= 0; i--) {
    const r = records[i];
    if (r.key === key && !r.finishedAt) return r;
  }
  return undefined;
}

export function getInvalidations(): readonly InvalidationEdge[] {
  return invalidations;
}

export function getVisitedRoutes(): readonly string[] {
  return routesVisited;
}

export function resetTelemetry(): void {
  records.length = 0;
  invalidations.length = 0;
  routesVisited.length = 0;
}
