/**
 * Experience Layer — the single Raman entrypoint.
 *
 * Every classroom / home / exam-hub surface calls `ramanAsk` with a
 * query + partial context. This module:
 *   1. Builds the unified ExperienceContext.
 *   2. Detects intent.
 *   3. Plans multi-agent execution.
 *   4. Runs the plan via the injected CapabilityInvoker.
 *   5. Presents one coherent Raman response.
 *   6. Emits workflow events + records the turn in history.
 *
 * The AI Orchestrator, Evaluation Pipeline, Knowledge Graph and Workflow
 * Engine are all reused (via injection at bootstrap). Nothing here
 * duplicates their behavior.
 */

import { buildExperienceContext, type ExperienceContext } from "./experience-context";
import { detectIntent } from "./experience-router";
import { planForIntent, type ExperiencePlan } from "./experience-planner";
import { executePlan, type ExecutionResult } from "./experience-executor";
import { presentResponse, type RamanResponse } from "./experience-presenter";
import { publishRamanEvent, RAMAN_EVENTS } from "./experience-events";
import { recordTurn } from "./experience-history";
import { loadMemory, rememberTopic } from "./experience-memory";
import { proactiveRecommendations, type ProactiveRecommendation } from "./experience-recommendations";

export type RamanAskInput = {
  query: string;
  context: Partial<ExperienceContext> & Pick<ExperienceContext, "user_id" | "surface">;
};

export type RamanAskResult = {
  context: ExperienceContext;
  plan: ExperiencePlan;
  execution: ExecutionResult;
  response: RamanResponse;
};

export async function ramanAsk(input: RamanAskInput): Promise<RamanAskResult> {
  const context = buildExperienceContext(input.context);
  const memory = await loadMemory(context.user_id);
  const enrichedContext: ExperienceContext = {
    ...context,
    preferences: {
      language: context.preferences?.language ?? memory.language,
      explanation_depth: context.preferences?.explanation_depth ?? memory.explanation_style,
      difficulty: context.preferences?.difficulty ?? memory.preferred_difficulty,
      style: context.preferences?.style ?? memory.presentation_style,
    },
  };

  publishRamanEvent({
    user_id: enrichedContext.user_id, name: RAMAN_EVENTS.Requested,
    correlation_id: enrichedContext.correlation_id,
    payload: { surface: enrichedContext.surface, query_length: input.query.length },
  });

  const signal = await detectIntent({ query: input.query, context: enrichedContext });
  publishRamanEvent({
    user_id: enrichedContext.user_id, name: RAMAN_EVENTS.IntentDetected,
    correlation_id: enrichedContext.correlation_id,
    payload: { intent: signal.intent, confidence: signal.confidence, capabilities: signal.suggested_capabilities },
  });

  const plan = planForIntent(signal, enrichedContext);
  publishRamanEvent({
    user_id: enrichedContext.user_id, name: RAMAN_EVENTS.PlanGenerated,
    correlation_id: enrichedContext.correlation_id,
    payload: { plan_id: plan.id, mode: plan.mode, steps: plan.steps.length },
  });

  const execution = await executePlan({ plan, context: enrichedContext });
  const response = presentResponse({ plan, result: execution, intent: signal.intent });

  publishRamanEvent({
    user_id: enrichedContext.user_id, name: RAMAN_EVENTS.ResponsePresented,
    correlation_id: enrichedContext.correlation_id,
    payload: {
      intent: signal.intent, latency_ms: response.telemetry.latency_ms,
      capabilities: response.telemetry.capabilities_used, partial: response.telemetry.partial,
    },
  });

  rememberTopic(enrichedContext.user_id, enrichedContext.chapter_id ?? enrichedContext.subject ?? signal.intent);
  recordTurn({
    turn_id: `turn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    user_id: enrichedContext.user_id,
    correlation_id: enrichedContext.correlation_id,
    surface: enrichedContext.surface,
    query: input.query,
    intent: signal.intent,
    confidence: signal.confidence,
    plan_id: plan.id,
    capabilities_used: response.telemetry.capabilities_used as ExperiencePlan["steps"][number]["capability"][],
    latency_ms: response.telemetry.latency_ms,
    success: !response.telemetry.partial,
    response_summary: response.text.slice(0, 400),
  });

  return { context: enrichedContext, plan, execution, response };
}

export async function ramanRecommend(
  input: { context: Partial<ExperienceContext> & Pick<ExperienceContext, "user_id" | "surface">; limit?: number },
): Promise<ProactiveRecommendation[]> {
  const context = buildExperienceContext(input.context);
  const recs = proactiveRecommendations(context, input.limit ?? 5);
  if (recs.length) {
    publishRamanEvent({
      user_id: context.user_id, name: RAMAN_EVENTS.RecommendationGenerated,
      correlation_id: context.correlation_id,
      payload: { count: recs.length, top: recs[0].kind },
    });
  }
  return recs;
}
