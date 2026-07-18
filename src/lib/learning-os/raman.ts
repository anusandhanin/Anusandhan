/**
 * Raman Runtime bridge.
 *
 * Raman never imports UI, never navigates, never knows routes. Given
 * an intent + context, Raman produces a `RamanPlan` — a list of
 * capability launches — and the runtime executes it. Whatever Raman
 * wants a student to do, it expresses through this module.
 */

import type { CapabilityId, LaunchContext, UserId } from "./types";
import { runtime } from "./runtime";
import { sessions } from "./session";

export interface RamanIntent {
  userId: UserId;
  goal: string; // free-text, forwarded to capability recommenders
  hint?: {
    conceptId?: string;
    chapterId?: string;
    examId?: string;
    preferredCapabilities?: CapabilityId[];
  };
}

export interface RamanPlanStep {
  capabilityId: CapabilityId;
  reason: string;
  context: LaunchContext;
}

export interface RamanPlan {
  intent: RamanIntent;
  steps: RamanPlanStep[];
}

export interface RamanExecution {
  plan: RamanPlan;
  results: Array<{ capabilityId: CapabilityId; ok: boolean; sessionId?: string; reason?: string }>;
}

export async function ramanBuildPlan(intent: RamanIntent): Promise<RamanPlan> {
  const preferred = intent.hint?.preferredCapabilities ?? [];
  const recs = await runtime.recommend({
    userId: intent.userId,
    emphasise: "learn",
  });

  const ordered = [
    ...preferred.map<RamanPlanStep>((id) => ({
      capabilityId: id,
      reason: "Requested by intent",
      context: {
        conceptId: intent.hint?.conceptId,
        chapterId: intent.hint?.chapterId,
        examId: intent.hint?.examId,
      },
    })),
    ...recs.slice(0, 3).map<RamanPlanStep>((r) => ({
      capabilityId: r.capabilityId,
      reason: r.reason,
      context: {
        conceptId: intent.hint?.conceptId,
        chapterId: intent.hint?.chapterId,
        examId: intent.hint?.examId,
      },
    })),
  ];

  // Dedupe while preserving order.
  const seen = new Set<string>();
  const steps = ordered.filter((s) => (seen.has(s.capabilityId) ? false : (seen.add(s.capabilityId), true)));
  return { intent, steps };
}

export async function ramanExecute(plan: RamanPlan): Promise<RamanExecution> {
  const results: RamanExecution["results"] = [];
  for (const step of plan.steps) {
    const res = await runtime.launch(
      { capability: step.capabilityId, context: step.context, surface: "raman-thread" },
      plan.intent.userId,
    );
    results.push({ capabilityId: step.capabilityId, ok: res.ok, sessionId: res.sessionId, reason: res.reason });
  }
  return { plan, results };
}

export function ramanResumable(userId: UserId) {
  return sessions.listResumable(userId);
}
