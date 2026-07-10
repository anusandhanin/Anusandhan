import type { CohortDefinition, SegmentRule } from "./types";
import { evaluateSegment, evaluateSegmentMany } from "./segmentation";

/**
 * Cohort registry (P22.1).
 *
 * Cohorts are named saved segments. Definitions live in-memory; concrete
 * persistence can be layered on later by any caller that supplies its own
 * loader/saver adapter.
 */

const cohorts = new Map<string, CohortDefinition>();

// Default suggested cohorts. Consumers may override them.
const DEFAULTS: CohortDefinition[] = [
  {
    key: "power-users",
    name: "Power users",
    rule: { op: "gte", field: "activityScore", value: 80 },
  },
  {
    key: "at-risk",
    name: "At-risk users",
    rule: {
      op: "and",
      rules: [
        { op: "lt", field: "activityScore", value: 20 },
        { op: "gt", field: "daysSinceSignup", value: 7 },
      ],
    },
  },
  {
    key: "premium",
    name: "Premium users",
    rule: { op: "eq", field: "subscription.tier", value: "premium" },
  },
];

for (const c of DEFAULTS) cohorts.set(c.key, c);

export function registerCohort(def: CohortDefinition): void {
  cohorts.set(def.key, def);
}

export function unregisterCohort(key: string): void {
  cohorts.delete(key);
}

export function listCohorts(): CohortDefinition[] {
  return [...cohorts.values()];
}

export function getCohort(key: string): CohortDefinition | undefined {
  return cohorts.get(key);
}

export function evaluateCohort<T>(key: string, subjects: T[]): T[] {
  const def = cohorts.get(key);
  if (!def) return [];
  return evaluateSegmentMany(def.rule, subjects);
}

export function inCohort(key: string, subject: unknown): boolean {
  const def = cohorts.get(key);
  if (!def) return false;
  return evaluateSegment(def.rule, subject);
}

export function __resetCohortsForTesting(): void {
  cohorts.clear();
  for (const c of DEFAULTS) cohorts.set(c.key, c);
}

export type { CohortDefinition, SegmentRule };
