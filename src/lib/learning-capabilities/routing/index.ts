/**
 * Routing infrastructure (V4).
 *
 * Every URL in the app resolves to exactly one capability. Redirects
 * from legacy paths live here so nothing is orphaned during migration.
 * Consumers must call `resolveRoute()` / `redirectFor()` instead of
 * hard-coding route strings.
 */

import type { Capability } from "../model";
import { getCapability, listCapabilities } from "../registry/index";

export type RouteClassification =
  | "primary"
  | "secondary"
  | "contextual"
  | "background"
  | "admin"
  | "developer"
  | "api"
  | "deprecated"
  | "orphan";

export interface RouteRecord {
  route: string;
  file: string;
  classification: RouteClassification;
  ownerCapability: string;
  redirectTarget?: string;
  directAccess: boolean;
  breadcrumbSource: string;
  searchVisibility: "indexed" | "hidden";
  notes?: string;
}

const ROUTE_MAP = new Map<string, RouteRecord>();
const REDIRECTS = new Map<string, string>();

export function registerRoute(record: RouteRecord): void {
  if (ROUTE_MAP.has(record.route)) {
    throw new Error(`[routing] Duplicate route "${record.route}"`);
  }
  ROUTE_MAP.set(record.route, record);
  if (record.redirectTarget) {
    REDIRECTS.set(record.route, record.redirectTarget);
  }
}

export function resolveRoute(url: string): {
  record?: RouteRecord;
  capability?: Capability;
} {
  const record = ROUTE_MAP.get(url);
  const capability = record ? getCapability(record.ownerCapability) : undefined;
  return { record, capability };
}

export function redirectFor(url: string): string | undefined {
  return REDIRECTS.get(url);
}

export function listRoutes(): RouteRecord[] {
  return Array.from(ROUTE_MAP.values());
}

/**
 * Audit helper — returns capabilities whose declared `entryRoutes` are
 * missing from the route map. CI uses this to enforce coverage.
 */
export function auditRouteCoverage(): {
  missingRoutes: string[];
  orphanRoutes: string[];
} {
  const declared = new Set<string>();
  for (const c of listCapabilities()) {
    for (const r of c.entryRoutes) declared.add(r);
  }
  const mapped = new Set(ROUTE_MAP.keys());
  const missingRoutes = Array.from(declared).filter((r) => !mapped.has(r));
  const orphanRoutes = Array.from(mapped).filter(
    (r) => !declared.has(r) && ROUTE_MAP.get(r)!.classification !== "api",
  );
  return { missingRoutes, orphanRoutes };
}

export function __resetRoutes(): void {
  ROUTE_MAP.clear();
  REDIRECTS.clear();
}
