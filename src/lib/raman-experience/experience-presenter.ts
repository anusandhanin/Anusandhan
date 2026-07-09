/**
 * Experience Presenter — merges multi-agent outputs into ONE coherent
 * Raman response. Never exposes agent names to the student.
 */

import type { ExperiencePlan } from "./experience-planner";
import type { ExecutionResult, CapabilityOutput } from "./experience-executor";
import type { StudentIntent } from "./experience-router";
import type { ExperienceAction } from "./experience-actions";
import { actionsForIntent } from "./experience-actions";

export type RamanResponse = {
  correlation_id: string;
  intent: StudentIntent;
  text: string;
  suggestions: ExperienceAction[];
  citations: Array<{ label: string; ref?: string }>;
  telemetry: {
    latency_ms: number;
    capabilities_used: string[];
    fallback_used: boolean;
    partial: boolean;
  };
};

function successfulOutputs(result: ExecutionResult): CapabilityOutput[] {
  return result.order
    .map((id) => result.outputs[id])
    .filter((o): o is CapabilityOutput => !!o && o.ok);
}

function mergeText(outputs: CapabilityOutput[], plan: ExperiencePlan): string {
  const chunks = outputs.map((o) => o.text?.trim()).filter((t): t is string => !!t);
  if (!chunks.length) return "I couldn't pull together a full answer just now — try rephrasing or narrowing the topic.";
  if (plan.aggregation === "sequential-chain") return chunks.join("\n\n");
  if (plan.aggregation === "primary+context") {
    const [primary, ...rest] = chunks;
    return rest.length ? `${primary}\n\n_Context:_\n${rest.join("\n\n")}` : primary;
  }
  // merge
  const unique = Array.from(new Set(chunks));
  return unique.join("\n\n");
}

export function presentResponse(input: {
  plan: ExperiencePlan;
  result: ExecutionResult;
  intent: StudentIntent;
}): RamanResponse {
  const outputs = successfulOutputs(input.result);
  const text = mergeText(outputs, input.plan);
  const capabilities_used = outputs.map((o) => o.capability);
  const fallback_used = input.result.order.some((id) => id.startsWith("fallback_"));
  const partial = input.result.errors.length > 0;
  const citations = outputs
    .map((o) => ({ label: o.producer ?? o.capability, ref: undefined }))
    .filter((c, i, arr) => arr.findIndex((x) => x.label === c.label) === i);

  return {
    correlation_id: input.result.correlation_id,
    intent: input.intent,
    text,
    suggestions: actionsForIntent(input.intent),
    citations,
    telemetry: {
      latency_ms: input.result.total_ms,
      capabilities_used,
      fallback_used,
      partial,
    },
  };
}
