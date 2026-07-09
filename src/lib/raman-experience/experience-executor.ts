/**
 * Experience Executor.
 *
 * Runs an ExperiencePlan by delegating each step to the AI Orchestrator
 * via an injected `CapabilityInvoker`. Never contains provider or agent
 * logic. Supports parallel / sequential / conditional / retry / fallback.
 */

import type { CapabilityId } from "./experience-capabilities";
import type { ExperienceContext } from "./experience-context";
import type { ExperiencePlan, PlanStep } from "./experience-planner";
import { reachableSteps } from "./experience-planner";
import { publishRamanEvent, RAMAN_EVENTS } from "./experience-events";

export type CapabilityInvocation = {
  step: PlanStep;
  context: ExperienceContext;
  upstream: Record<string, CapabilityOutput | undefined>;
};

export type CapabilityOutput = {
  capability: CapabilityId;
  ok: boolean;
  data?: unknown;
  text?: string;
  error?: string;
  latency_ms: number;
  producer?: string;
};

export type CapabilityInvoker = (
  input: CapabilityInvocation,
) => Promise<CapabilityOutput>;

let invoker: CapabilityInvoker | null = null;

export function configureCapabilityInvoker(fn: CapabilityInvoker | null): void {
  invoker = fn;
}

async function invoke(step: PlanStep, ctx: ExperienceContext, upstream: Record<string, CapabilityOutput | undefined>): Promise<CapabilityOutput> {
  const started = Date.now();
  if (!invoker) {
    return {
      capability: step.capability,
      ok: true,
      text: `[${step.capability}] fallback stub — invoker not configured.`,
      latency_ms: Date.now() - started,
    };
  }
  try {
    return await invoker({ step, context: ctx, upstream });
  } catch (err) {
    return {
      capability: step.capability, ok: false,
      error: err instanceof Error ? err.message : String(err),
      latency_ms: Date.now() - started,
    };
  }
}

export type ExecutionResult = {
  plan_id: string;
  correlation_id: string;
  outputs: Record<string, CapabilityOutput>;
  order: string[];
  errors: Array<{ step_id: string; message: string }>;
  total_ms: number;
};

async function withRetry(
  step: PlanStep, ctx: ExperienceContext, upstream: Record<string, CapabilityOutput | undefined>,
  attempts = 2,
): Promise<CapabilityOutput> {
  let last: CapabilityOutput | undefined;
  for (let i = 0; i < attempts; i++) {
    const out = await invoke(step, ctx, upstream);
    if (out.ok) return out;
    last = out;
  }
  return last ?? { capability: step.capability, ok: false, error: "no result", latency_ms: 0 };
}

export async function executePlan(input: {
  plan: ExperiencePlan; context: ExperienceContext;
}): Promise<ExecutionResult> {
  const { plan, context } = input;
  const steps = reachableSteps(plan);
  const outputs: Record<string, CapabilityOutput> = {};
  const order: string[] = [];
  const errors: Array<{ step_id: string; message: string }> = [];
  const t0 = Date.now();

  publishRamanEvent({
    user_id: context.user_id, name: RAMAN_EVENTS.ExecutionStarted,
    correlation_id: context.correlation_id,
    payload: { plan_id: plan.id, mode: plan.mode, steps: steps.length },
  });

  const runStep = async (step: PlanStep): Promise<void> => {
    const out = await withRetry(step, context, outputs);
    outputs[step.id] = out;
    order.push(step.id);
    if (!out.ok && !step.optional) errors.push({ step_id: step.id, message: out.error ?? "unknown" });
  };

  if (plan.mode === "parallel") {
    // Respect depends_on: run zero-dep steps first, then dependents.
    const seeds = steps.filter((s) => s.depends_on.length === 0);
    const dependents = steps.filter((s) => s.depends_on.length > 0);
    await Promise.all(seeds.map(runStep));
    for (const s of dependents) await runStep(s);
  } else {
    // Sequential / conditional / single — honor declaration order + deps.
    for (const s of steps) {
      if (s.depends_on.some((d) => outputs[d]?.ok === false)) {
        if (!s.optional) errors.push({ step_id: s.id, message: `dependency failed` });
        continue;
      }
      await runStep(s);
    }
  }

  // Fallback: if primary composer failed, try declared fallback capabilities.
  const compositeMissing = errors.length > 0;
  if (compositeMissing && plan.fallback.length) {
    for (const capability of plan.fallback) {
      const step: PlanStep = {
        id: `fallback_${capability}`, capability, mode: "single",
        depends_on: [], optional: false, reason: "fallback",
      };
      const out = await withRetry(step, context, outputs, 1);
      outputs[step.id] = out;
      order.push(step.id);
      if (out.ok) break;
    }
  }

  const total_ms = Date.now() - t0;
  publishRamanEvent({
    user_id: context.user_id, name: RAMAN_EVENTS.ExecutionCompleted,
    correlation_id: context.correlation_id,
    payload: { plan_id: plan.id, ok: errors.length === 0, total_ms, steps: order.length },
  });

  return { plan_id: plan.id, correlation_id: context.correlation_id, outputs, order, errors, total_ms };
}
