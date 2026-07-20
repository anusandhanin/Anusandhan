/**
 * Query Telemetry V3 — Rule-based optimization engine.
 * Deterministic recommendations only. No AI.
 */
import { getBudgets } from "./budgets";
import { aggregateByKey, computeRouteSummaries } from "./metrics";
import { getInvalidations } from "./storage";

export type SuggestionPriority = "high" | "medium" | "low";

export interface Suggestion {
  id: string;
  title: string;
  detail: string;
  priority: SuggestionPriority;
  subject: string;
  action: string;
}

export function computeSuggestions(): Suggestion[] {
  const b = getBudgets();
  const aggs = aggregateByKey();
  const routes = computeRouteSummaries();
  const invByKey = new Map<string, number>();
  for (const e of getInvalidations()) invByKey.set(e.key, (invByKey.get(e.key) ?? 0) + 1);

  const out: Suggestion[] = [];

  for (const a of aggs) {
    if (a.avgBytes > b.payloadBytes) {
      out.push({
        id: `split:${a.key}`,
        title: "Split summary/detail query",
        detail: `${a.key} averages ${(a.avgBytes / 1024).toFixed(1)} KB per fetch. Consider a lightweight list query plus an on-demand detail query.`,
        priority: a.avgBytes > b.payloadBytes * 2 ? "high" : "medium",
        subject: a.key,
        action: "split-payload",
      });
    }
    if (a.owners.size > b.duplicateOwners) {
      out.push({
        id: `hoist:${a.key}`,
        title: "Hoist duplicated query",
        detail: `${a.key} is fetched by ${a.owners.size} components (${Array.from(a.owners).slice(0, 3).join(", ")}). Move it into a shared hook or provider.`,
        priority: a.owners.size > 3 ? "high" : "medium",
        subject: a.key,
        action: "hoist-hook",
      });
    }
    if (a.dbCost > b.dbCost) {
      out.push({
        id: `narrow:${a.key}`,
        title: "Narrow SELECT / add pagination",
        detail: `${a.key} DB cost ${a.dbCost.toLocaleString()}. Select only required columns and page results (limit + range).`,
        priority: a.dbCost > b.dbCost * 3 ? "high" : "medium",
        subject: a.key,
        action: "narrow-select",
      });
    }
    if (a.refetches > b.refetches) {
      out.push({
        id: `refetch:${a.key}`,
        title: "Reduce refetch frequency",
        detail: `${a.key} refetched ${a.refetches}×. Check invalidation graph or raise staleTime.`,
        priority: a.refetches > b.refetches * 2 ? "high" : "medium",
        subject: a.key,
        action: "check-invalidation",
      });
    }
    if ((invByKey.get(a.key) ?? 0) > b.invalidations) {
      out.push({
        id: `inv:${a.key}`,
        title: "Excessive invalidations",
        detail: `${a.key} invalidated ${invByKey.get(a.key)}×. Prefer setQueryData or narrower key targeting.`,
        priority: "medium",
        subject: a.key,
        action: "invalidation-graph",
      });
    }
    if (a.retries > b.retries) {
      out.push({
        id: `retry:${a.key}`,
        title: "Retry storm",
        detail: `${a.key} retried ${a.retries}×. Check server errors and lower retry ceiling.`,
        priority: "high",
        subject: a.key,
        action: "retry-cap",
      });
    }
    if (a.avgDurationMs > b.durationMs) {
      out.push({
        id: `slow:${a.key}`,
        title: "Slow query — consider caching",
        detail: `${a.key} takes ${a.avgDurationMs.toFixed(0)}ms avg. Cache at edge or precompute in server function.`,
        priority: a.avgDurationMs > b.durationMs * 2 ? "high" : "medium",
        subject: a.key,
        action: "precompute",
      });
    }
  }

  for (const r of routes) {
    if (r.queries > b.blockingQueries) {
      out.push({
        id: `defer:${r.route}`,
        title: "Defer non-critical queries",
        detail: `${r.route} loads ${r.queries} queries on mount. Move non-critical ones behind useAppIdle or user interaction.`,
        priority: r.queries > b.blockingQueries * 1.5 ? "high" : "medium",
        subject: r.route,
        action: "defer-idle",
      });
    }
  }

  const priorityRank: Record<SuggestionPriority, number> = { high: 0, medium: 1, low: 2 };
  return out.sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]);
}

export function topOpportunities(limit = 5): Suggestion[] {
  return computeSuggestions().slice(0, limit);
}
