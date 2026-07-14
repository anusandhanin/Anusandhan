/**
 * In-memory evidence store — recommendations, observations, strategy
 * runs, experiment assignments. Matches sibling engines (LPE, ALJE,
 * LIE) which also keep local state in-process; a persistence adapter
 * can be layered later without changing the public surface.
 */

import type {
  ExperimentDefinition,
  OutcomeObservation,
  RecommendationLifecycle,
  RecommendationRecord,
  StrategyDefinition,
} from "./types";

interface UserStore {
  recommendations: Map<string, RecommendationRecord>;
  observations: OutcomeObservation[];
  strategyRuns: Map<string, { runs: number; completions: number; observationIds: string[] }>;
  journeyRuns: Map<string, { runs: number; completions: number; observationIds: string[] }>;
  capabilityContribs: Map<string, string[]>;   // capability -> observationIds
  experimentAssignments: Map<string, string>;  // experimentId -> armId
}

const stores = new Map<string, UserStore>();
const strategies = new Map<string, StrategyDefinition>();
const experiments = new Map<string, ExperimentDefinition>();

function ensure(userId: string): UserStore {
  let s = stores.get(userId);
  if (!s) {
    s = {
      recommendations: new Map(),
      observations: [],
      strategyRuns: new Map(),
      journeyRuns: new Map(),
      capabilityContribs: new Map(),
      experimentAssignments: new Map(),
    };
    stores.set(userId, s);
  }
  return s;
}

// Recommendations
export function upsertRecommendation(r: RecommendationRecord): void {
  ensure(r.userId).recommendations.set(r.id, r);
}
export function updateRecommendationStatus(
  userId: string, id: string, status: RecommendationLifecycle, meta?: Record<string, unknown>,
): RecommendationRecord | null {
  const rec = ensure(userId).recommendations.get(id);
  if (!rec) return null;
  const next: RecommendationRecord = {
    ...rec, status, updatedAt: new Date().toISOString(),
    metadata: { ...(rec.metadata ?? {}), ...(meta ?? {}) },
  };
  ensure(userId).recommendations.set(id, next);
  return next;
}
export function listRecommendations(userId: string): RecommendationRecord[] {
  return Array.from(ensure(userId).recommendations.values());
}

// Observations
export function recordObservation(o: OutcomeObservation): void {
  const s = ensure(o.userId);
  s.observations.push(o);
  if (s.observations.length > 2000) s.observations.splice(0, s.observations.length - 2000);
  if (o.capability) {
    const arr = s.capabilityContribs.get(o.capability) ?? [];
    arr.push(o.id); s.capabilityContribs.set(o.capability, arr);
  }
  if (o.strategyId) {
    const r = s.strategyRuns.get(o.strategyId) ?? { runs: 0, completions: 0, observationIds: [] };
    r.observationIds.push(o.id);
    s.strategyRuns.set(o.strategyId, r);
  }
  if (o.journeyId) {
    const r = s.journeyRuns.get(o.journeyId) ?? { runs: 0, completions: 0, observationIds: [] };
    r.observationIds.push(o.id);
    s.journeyRuns.set(o.journeyId, r);
  }
}
export function listObservations(
  userId: string,
  filter?: Partial<Pick<OutcomeObservation, "capability" | "strategyId" | "journeyId" | "metric" | "recommendationId">>,
): OutcomeObservation[] {
  const all = ensure(userId).observations;
  if (!filter) return all.slice();
  return all.filter((o) =>
    (filter.capability ? o.capability === filter.capability : true) &&
    (filter.strategyId ? o.strategyId === filter.strategyId : true) &&
    (filter.journeyId ? o.journeyId === filter.journeyId : true) &&
    (filter.metric ? o.metric === filter.metric : true) &&
    (filter.recommendationId ? o.recommendationId === filter.recommendationId : true),
  );
}

// Strategy runs
export function markStrategyRun(userId: string, strategyId: string): void {
  const s = ensure(userId);
  const r = s.strategyRuns.get(strategyId) ?? { runs: 0, completions: 0, observationIds: [] };
  r.runs += 1; s.strategyRuns.set(strategyId, r);
}
export function markStrategyCompletion(userId: string, strategyId: string): void {
  const s = ensure(userId);
  const r = s.strategyRuns.get(strategyId) ?? { runs: 0, completions: 0, observationIds: [] };
  r.completions += 1; s.strategyRuns.set(strategyId, r);
}
export function getStrategyRuns(userId: string, strategyId: string):
  { runs: number; completions: number; observationIds: string[] } {
  return ensure(userId).strategyRuns.get(strategyId) ?? { runs: 0, completions: 0, observationIds: [] };
}

// Journey runs
export function markJourneyRun(userId: string, journeyDefinitionId: string): void {
  const s = ensure(userId);
  const r = s.journeyRuns.get(journeyDefinitionId) ?? { runs: 0, completions: 0, observationIds: [] };
  r.runs += 1; s.journeyRuns.set(journeyDefinitionId, r);
}
export function markJourneyCompletion(userId: string, journeyDefinitionId: string): void {
  const s = ensure(userId);
  const r = s.journeyRuns.get(journeyDefinitionId) ?? { runs: 0, completions: 0, observationIds: [] };
  r.completions += 1; s.journeyRuns.set(journeyDefinitionId, r);
}
export function getJourneyRuns(userId: string, journeyDefinitionId: string):
  { runs: number; completions: number; observationIds: string[] } {
  return ensure(userId).journeyRuns.get(journeyDefinitionId) ?? { runs: 0, completions: 0, observationIds: [] };
}

// Capability contributions
export function getCapabilityObservationIds(userId: string, capability: string): string[] {
  return ensure(userId).capabilityContribs.get(capability)?.slice() ?? [];
}

// Strategies
export function registerStrategy(def: StrategyDefinition): void { strategies.set(def.id, def); }
export function getStrategy(id: string): StrategyDefinition | undefined { return strategies.get(id); }
export function listStrategies(): StrategyDefinition[] { return Array.from(strategies.values()); }

// Experiments
export function registerExperiment(def: ExperimentDefinition): void { experiments.set(def.id, def); }
export function getExperiment(id: string): ExperimentDefinition | undefined { return experiments.get(id); }
export function listExperiments(): ExperimentDefinition[] { return Array.from(experiments.values()); }

export function assignExperimentArm(userId: string, experimentId: string): string | null {
  const exp = experiments.get(experimentId);
  if (!exp || !exp.enabled) return null;
  const s = ensure(userId);
  const existing = s.experimentAssignments.get(experimentId);
  if (existing) return existing;
  const total = exp.arms.reduce((a, x) => a + x.weight, 0) || 1;
  let r = Math.random() * total;
  for (const arm of exp.arms) {
    r -= arm.weight;
    if (r <= 0) { s.experimentAssignments.set(experimentId, arm.id); return arm.id; }
  }
  const last = exp.arms[exp.arms.length - 1].id;
  s.experimentAssignments.set(experimentId, last);
  return last;
}
export function getAssignedArm(userId: string, experimentId: string): string | null {
  return ensure(userId).experimentAssignments.get(experimentId) ?? null;
}

export function _resetLEFForTests(): void {
  stores.clear(); strategies.clear(); experiments.clear();
}
