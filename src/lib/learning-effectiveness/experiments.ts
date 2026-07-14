/**
 * Safe Experiments — optional. Each experiment has weighted arms, a
 * primary success metric and a rollback rule. Assignment is sticky per
 * user. The framework remains valuable even with zero experiments
 * registered.
 */

import {
  assignExperimentArm,
  getAssignedArm,
  listExperiments,
  listObservations,
  registerExperiment,
  getExperiment,
} from "./store";
import { scoreFromObservations } from "./scoring";
import type {
  ExperimentDefinition,
  ExperimentResult,
  ExperimentResultArm,
} from "./types";

export function defineExperiment(def: ExperimentDefinition): void { registerExperiment(def); }

export function pickExperimentArm(userId: string, experimentId: string): string | null {
  return getAssignedArm(userId, experimentId) ?? assignExperimentArm(userId, experimentId);
}

export function experimentResult(
  userId: string, experimentId: string,
): ExperimentResult | null {
  const def = getExperiment(experimentId);
  if (!def) return null;
  const arms: ExperimentResultArm[] = def.arms.map((arm) => {
    const obs = listObservations(userId).filter(
      (o) => o.metadata?.experimentArm === arm.id && o.metric === def.metric,
    );
    const score = scoreFromObservations(obs);
    const avg = obs.length ? obs.reduce((a, o) => a + o.value, 0) / obs.length : 0;
    return { armId: arm.id, runs: obs.length, averageOutcome: avg, score };
  });

  const eligible = arms.filter((a) => a.runs >= def.minSample);
  const winner = eligible.sort((a, b) => b.averageOutcome - a.averageOutcome)[0]?.armId;
  const meets = winner ? (arms.find((a) => a.armId === winner)?.averageOutcome ?? 0) >= def.successThreshold : false;

  let rollback = false;
  if (def.rollbackOn) {
    for (const arm of arms) {
      const obs = listObservations(userId).filter(
        (o) => o.metadata?.experimentArm === arm.armId && o.metric === def.rollbackOn!.metric,
      );
      const delta = obs.length ? obs.reduce((a, o) => a + (o.delta ?? 0), 0) / obs.length : 0;
      if (delta <= -def.rollbackOn.drop) { rollback = true; break; }
    }
  }

  return {
    experimentId,
    arms,
    winner: meets ? winner : undefined,
    rollback,
    updatedAt: new Date().toISOString(),
  };
}

export function allExperimentResults(userId: string): ExperimentResult[] {
  return listExperiments()
    .map((e) => experimentResult(userId, e.id))
    .filter((v): v is ExperimentResult => Boolean(v));
}
