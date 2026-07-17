/**
 * Orchestration Layer (V4) — contract layer.
 *
 * Multi-step learning workflows (Reader → Notes → Mind Map → Flashcards
 * → Quiz → Revision) are represented as `OrchestrationPlan`s. Raman and
 * the app compose plans out of capability ids; the runner launches each
 * step through the registry — never through navigation.
 */

import type { ArtifactKind } from "../model";
import { getCapability } from "../registry/index";

export interface OrchestrationStep {
  capabilityId: string;
  purpose: string;
  input?: { kind: ArtifactKind; id?: string };
  optional?: boolean;
}

export interface OrchestrationPlan {
  id: string;
  title: string;
  origin: "raman" | "system" | "user";
  steps: OrchestrationStep[];
}

export interface StepResult {
  step: OrchestrationStep;
  ok: boolean;
  producedArtifactId?: string;
  error?: string;
}

export interface StepLauncher {
  (step: OrchestrationStep, plan: OrchestrationPlan): Promise<StepResult>;
}

let launcher: StepLauncher | null = null;

/**
 * Adapter (Phase 1+) installs a launcher. Until then, `runPlan()` throws
 * loudly to make missing wiring obvious in tests.
 */
export function installStepLauncher(fn: StepLauncher): void {
  launcher = fn;
}

export function validatePlan(plan: OrchestrationPlan): string[] {
  const errors: string[] = [];
  if (plan.steps.length === 0) errors.push("Plan has no steps");
  for (const step of plan.steps) {
    if (!getCapability(step.capabilityId)) {
      errors.push(`Unknown capability "${step.capabilityId}"`);
    }
  }
  return errors;
}

export async function runPlan(
  plan: OrchestrationPlan,
): Promise<StepResult[]> {
  if (!launcher) {
    throw new Error("[orchestration] No StepLauncher installed");
  }
  const errors = validatePlan(plan);
  if (errors.length) throw new Error(`[orchestration] ${errors.join("; ")}`);

  const results: StepResult[] = [];
  for (const step of plan.steps) {
    const result = await launcher(step, plan);
    results.push(result);
    if (!result.ok && !step.optional) break;
  }
  return results;
}

export function __resetOrchestration(): void {
  launcher = null;
}
