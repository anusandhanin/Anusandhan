import type { ExperimentDefinition, ExperimentVariant } from "./types";
export type { ExperimentDefinition, ExperimentVariant };

/**
 * Deterministic experimentation engine (P22.1).
 *
 * Assignment is a deterministic function of (experimentKey, subjectId),
 * so a user always sees the same variant for a given experiment even
 * without persistence. Persistence in `beta_experiment_assignments` is
 * additive — used for analytics joins, not for correctness.
 */

// FNV-1a 32-bit hash. Same algorithm used by feature-flag rollout so
// operators can compare bucket assignments across the two systems.
function fnv1a(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function bucketFor(experimentKey: string, subjectId: string): number {
  return fnv1a(`${experimentKey}:${subjectId}`) / 0xffffffff;
}

export function validateVariants(variants: ExperimentVariant[]): void {
  const total = variants.reduce((sum, v) => sum + v.weight, 0);
  if (Math.abs(total - 1) > 1e-6) {
    throw new Error(`variant weights must sum to 1 (got ${total})`);
  }
  const keys = new Set(variants.map((v) => v.key));
  if (keys.size !== variants.length) throw new Error("variant keys must be unique");
}

export function assignVariant(
  experiment: ExperimentDefinition,
  subjectId: string,
): ExperimentVariant | null {
  if (experiment.status !== "running") return null;
  if (experiment.variants.length === 0) return null;
  const bucket = bucketFor(experiment.key, subjectId);
  let cursor = 0;
  for (const variant of experiment.variants) {
    cursor += variant.weight;
    if (bucket < cursor) return variant;
  }
  return experiment.variants[experiment.variants.length - 1] ?? null;
}

export interface StatSummary {
  variant: string;
  users: number;
  conversions: number;
  conversionRate: number;
}

/** Simple frequentist summary — reports rates, no significance claim. */
export function summarizeExperiment(input: {
  variants: ExperimentVariant[];
  assignments: Array<{ userId: string; variant: string }>;
  conversions: Array<{ userId: string }>;
}): StatSummary[] {
  const conv = new Set(input.conversions.map((c) => c.userId));
  const usersByVariant = new Map<string, Set<string>>();
  for (const a of input.assignments) {
    const set = usersByVariant.get(a.variant) ?? new Set<string>();
    set.add(a.userId);
    usersByVariant.set(a.variant, set);
  }
  return input.variants.map((v) => {
    const users = usersByVariant.get(v.key) ?? new Set<string>();
    const converted = [...users].filter((u) => conv.has(u)).length;
    return {
      variant: v.key,
      users: users.size,
      conversions: converted,
      conversionRate: users.size === 0 ? 0 : Number((converted / users.size).toFixed(4)),
    };
  });
}
