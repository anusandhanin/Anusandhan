/**
 * ramanDo — the single "act" entry point.
 *
 * Complements `ramanAsk` (query → response) and `ramanRecommend`
 * (context → suggestions) with an imperative surface for executing an
 * `ExperienceAction` (open panel, start session, open flashcards, take
 * a break, …). UI surfaces call `ramanDo({ action, context })` instead
 * of dispatching to a specific system — the façade decides how to route.
 *
 * Additive: it composes the existing capability invoker + workspace
 * event bus. It never bypasses either.
 */
import { buildExperienceContext, type ExperienceContext } from "./experience-context";
import type { ExperienceAction } from "./experience-actions";
import { publishRamanEvent, RAMAN_EVENTS } from "./experience-events";
import { executePlan } from "./experience-executor";
import type { CapabilityId } from "./experience-capabilities";
import { dispatchRamanAction } from "@/lib/raman-bus";

export type RamanDoInput = {
  action: ExperienceAction;
  context: Partial<ExperienceContext> & Pick<ExperienceContext, "user_id" | "surface">;
  params?: Record<string, unknown>;
};

export type RamanDoResult = {
  ok: boolean;
  kind: ExperienceAction["kind"];
  capability?: CapabilityId;
  latency_ms: number;
  output?: unknown;
  error?: string;
};

export async function ramanDo(input: RamanDoInput): Promise<RamanDoResult> {
  const started = Date.now();
  const context = buildExperienceContext(input.context);
  const merged = { ...(input.action.params ?? {}), ...(input.params ?? {}) };

  publishRamanEvent({
    user_id: context.user_id,
    name: RAMAN_EVENTS.ActionInvoked,
    correlation_id: context.correlation_id,
    payload: { kind: input.action.kind, capability: input.action.capability ?? null },
  });

  try {
    // Capability-backed actions go through the executor so orchestrator +
    // evaluation + workflow all remain in the loop.
    if (input.action.capability) {
      const execution = await executePlan({
        plan: {
          id: `do_${Date.now().toString(36)}`,
          correlation_id: context.correlation_id,
          user_id: context.user_id,
          intent: "next-best-action",
          mode: "single",
          steps: [
            {
              id: "s1",
              capability: input.action.capability,
              mode: "single",
              depends_on: [],
              optional: false,
              reason: input.action.label,
              input_hint: { ...merged, __action_kind: input.action.kind },
            },
          ],
          fallback: [],
          aggregation: "merge",
        },
        context,
      });
      const first = execution.outputs[0];
      return {
        ok: !first?.error,
        kind: input.action.kind,
        capability: input.action.capability,
        latency_ms: Date.now() - started,
        output: first?.data,
        error: first?.error,
      };
    }

    // Pure UI actions (ask-followup, take-break, open-panel without a
    // capability) forward through the Raman bus so open surfaces react.
    dispatchRamanAction(input.action.label, { label: input.action.label, source: `ramanDo:${input.action.kind}` });
    return {
      ok: true,
      kind: input.action.kind,
      latency_ms: Date.now() - started,
    };
  } catch (e) {
    return {
      ok: false,
      kind: input.action.kind,
      capability: input.action.capability,
      latency_ms: Date.now() - started,
      error: e instanceof Error ? e.message : String(e),
    };
  }
}
