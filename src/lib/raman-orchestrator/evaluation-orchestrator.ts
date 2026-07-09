/**
 * Raman AI Orchestrator — Evaluation Orchestration Policy
 *
 * Centralized enforcement point for every AI-generated artifact.
 * No agent may call the Evaluation Provider directly. Every artifact
 * flows through this module, which owns the canonical pipeline:
 *
 *   Generation → Schema Validation → Rule-Based Evaluation → LLM Evaluation
 *   → Knowledge Graph Validation → Duplicate Detection → Quality Aggregation
 *   → Decision → Persistence → Event Publication
 *
 * Additive: existing agents keep their generator APIs; the orchestrator
 * inserts this pipeline transparently before persistence.
 */

import {
  evaluationRegistry,
  type EvaluationProvider,
  type EvaluationRequest,
  type EvaluationResponse,
  type EvaluationDecision,
  type ArtifactType,
  type EvaluationContext,
} from "@/lib/evaluation";

// ---------- Types ----------

export type OrchestratedAgent =
  | "document_reader"
  | "exam_architect"
  | "syllabus_builder"
  | "pyq_intelligence"
  | "mock_architect"
  | "content_generator"
  | "analytics_readiness"
  | "daily_mission"
  | "notification_watcher"
  | (string & {});

export type OrchestrationStage =
  | "generation"
  | "schema_validation"
  | "rule_based_evaluation"
  | "llm_evaluation"
  | "knowledge_graph_validation"
  | "duplicate_detection"
  | "quality_aggregation"
  | "decision"
  | "persistence"
  | "event_publication";

export type OrchestrationEventName =
  | "GenerationStarted"
  | "GenerationCompleted"
  | "EvaluationStarted"
  | "EvaluationCompleted"
  | "EvaluationFailed"
  | "ValidationFailed"
  | "KnowledgeGraphUpdated"
  | "ArtifactApproved"
  | "ArtifactRejected"
  | "ArtifactRetried";

export type OrchestrationEvent = {
  name: OrchestrationEventName;
  execution_id: string;
  workflow_id: string;
  correlation_id: string;
  artifact_id: string;
  agent: OrchestratedAgent;
  artifact_type: ArtifactType;
  timestamp: string;
  data?: Record<string, unknown>;
};

export type StageResult = {
  stage: OrchestrationStage;
  ok: boolean;
  duration_ms: number;
  recoverable?: boolean;
  details?: Record<string, unknown>;
  error?: string;
};

export type OrchestrationDecision =
  | "Approved"
  | "ApprovedWithWarnings"
  | "Retry"
  | "Reject"
  | "ManualReview"
  | "Escalate";

export type OrchestrationRetryPolicy = {
  max_attempts: number;
  backoff_ms: number;
  retry_on: Array<
    "provider_unavailable" | "rate_limit" | "timeout" | "transient_validation"
  >;
};

export const DEFAULT_ORCHESTRATION_RETRY: OrchestrationRetryPolicy = {
  max_attempts: 3,
  backoff_ms: 750,
  retry_on: ["provider_unavailable", "rate_limit", "timeout", "transient_validation"],
};

export type OrchestrationHooks = {
  schemaValidate?: (artifact: unknown, type: ArtifactType) => Promise<boolean> | boolean;
  knowledgeGraphValidate?: (artifact: unknown, ctx?: EvaluationContext) =>
    | Promise<{ ok: boolean; issues?: string[] }>
    | { ok: boolean; issues?: string[] };
  duplicateDetect?: (artifact: unknown, ctx?: EvaluationContext) =>
    | Promise<{ duplicate: boolean; similarity?: number }>
    | { duplicate: boolean; similarity?: number };
  persist?: (input: {
    artifact: unknown;
    artifact_type: ArtifactType;
    evaluation: EvaluationResponse;
    decision: OrchestrationDecision;
  }) => Promise<{ id: string }> | { id: string };
  publishEvent?: (event: OrchestrationEvent) => Promise<void> | void;
  authorize?: (input: {
    agent: OrchestratedAgent;
    artifact_type: ArtifactType;
    context?: EvaluationContext;
  }) => Promise<boolean> | boolean;
};

export type OrchestrateArtifactInput = {
  agent: OrchestratedAgent;
  artifact_type: ArtifactType;
  generate: () => Promise<unknown> | unknown;
  context?: EvaluationContext;
  provider?: string;
  correlation_id?: string;
  workflow_id?: string;
  retry_policy?: Partial<OrchestrationRetryPolicy>;
  hooks?: OrchestrationHooks;
  thresholds?: EvaluationRequest["thresholds"];
};

export type OrchestrationAudit = {
  execution_id: string;
  workflow_id: string;
  correlation_id: string;
  artifact_id: string;
  agent: OrchestratedAgent;
  artifact_type: ArtifactType;
  provider: string;
  model?: string;
  prompt_version?: string;
  schema_version?: string;
  timestamp: string;
  retry_count: number;
  latency_ms: number;
  cost_usd: number;
  quality_score: number;
  decision: OrchestrationDecision;
  stages: StageResult[];
  evaluation?: EvaluationResponse;
};

export type OrchestrateArtifactResult = {
  execution_id: string;
  workflow_id: string;
  correlation_id: string;
  decision: OrchestrationDecision;
  artifact_id: string;
  artifact?: unknown;
  evaluation?: EvaluationResponse;
  audit: OrchestrationAudit;
  events: OrchestrationEvent[];
};

// ---------- Helpers ----------

function newId(prefix: string) {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function isRecoverable(err: unknown, policy: OrchestrationRetryPolicy): boolean {
  const msg = (err instanceof Error ? err.message : String(err ?? "")).toLowerCase();
  return policy.retry_on.some((k) => {
    if (k === "provider_unavailable") return /unavailable|econnrefused|network/.test(msg);
    if (k === "rate_limit") return /rate.?limit|429/.test(msg);
    if (k === "timeout") return /timeout|etimedout/.test(msg);
    if (k === "transient_validation") return /transient|temporar/.test(msg);
    return false;
  });
}

function mapDecision(d: EvaluationDecision): OrchestrationDecision {
  switch (d) {
    case "approved":
      return "Approved";
    case "approved_with_warnings":
      return "ApprovedWithWarnings";
    case "retry":
      return "Retry";
    case "reject":
      return "Reject";
    case "manual_review":
      return "ManualReview";
    case "escalate":
      return "Escalate";
  }
}

// ---------- Core Orchestration ----------

/**
 * Single enforcement point. All AI agents must funnel artifacts through this.
 */
export async function orchestrateArtifact(
  input: OrchestrateArtifactInput,
): Promise<OrchestrateArtifactResult> {
  const execution_id = newId("exec");
  const workflow_id = input.workflow_id ?? newId("wf");
  const correlation_id = input.correlation_id ?? newId("corr");
  const artifact_id = newId("art");
  const started = Date.now();

  const retry: OrchestrationRetryPolicy = {
    ...DEFAULT_ORCHESTRATION_RETRY,
    ...input.retry_policy,
  };

  const events: OrchestrationEvent[] = [];
  const stages: StageResult[] = [];
  const hooks = input.hooks ?? {};

  const emit = async (
    name: OrchestrationEventName,
    data?: Record<string, unknown>,
  ) => {
    const ev: OrchestrationEvent = {
      name,
      execution_id,
      workflow_id,
      correlation_id,
      artifact_id,
      agent: input.agent,
      artifact_type: input.artifact_type,
      timestamp: new Date().toISOString(),
      data,
    };
    events.push(ev);
    if (hooks.publishEvent) {
      try {
        await hooks.publishEvent(ev);
      } catch {
        /* observability failure must not break pipeline */
      }
    }
  };

  const runStage = async <T>(
    stage: OrchestrationStage,
    fn: () => Promise<T> | T,
  ): Promise<{ ok: true; value: T } | { ok: false; error: unknown }> => {
    const t = Date.now();
    try {
      const value = await fn();
      stages.push({ stage, ok: true, duration_ms: Date.now() - t });
      return { ok: true, value };
    } catch (error) {
      stages.push({
        stage,
        ok: false,
        duration_ms: Date.now() - t,
        recoverable: isRecoverable(error, retry),
        error: error instanceof Error ? error.message : String(error),
      });
      return { ok: false, error };
    }
  };

  // --- Security gate ---
  if (hooks.authorize) {
    const ok = await hooks.authorize({
      agent: input.agent,
      artifact_type: input.artifact_type,
      context: input.context,
    });
    if (!ok) {
      const audit = finalizeAudit({
        execution_id, workflow_id, correlation_id, artifact_id,
        agent: input.agent, artifact_type: input.artifact_type,
        provider: input.provider ?? "unauthorized",
        started, retry_count: 0, quality_score: 0,
        decision: "Reject", stages,
      });
      await emit("ArtifactRejected", { reason: "unauthorized" });
      return { execution_id, workflow_id, correlation_id, decision: "Reject", artifact_id, audit, events };
    }
  }

  // --- Retry loop across pipeline ---
  let attempt = 0;
  let lastRecoverable = false;

  while (attempt < retry.max_attempts) {
    attempt++;
    if (attempt > 1) {
      await emit("ArtifactRetried", { attempt });
      await new Promise((r) => setTimeout(r, retry.backoff_ms * (attempt - 1)));
    }

    // 1. Generation
    await emit("GenerationStarted", { attempt });
    const gen = await runStage("generation", () => input.generate());
    if (!gen.ok) {
      await emit("EvaluationFailed", { stage: "generation", error: String(gen.error) });
      lastRecoverable = stages[stages.length - 1]?.recoverable ?? false;
      if (lastRecoverable && attempt < retry.max_attempts) continue;
      return reject("generation_failed");
    }
    const artifact = gen.value;
    await emit("GenerationCompleted");

    // 2. Schema Validation
    const schema = await runStage("schema_validation", async () => {
      if (!hooks.schemaValidate) return true;
      return hooks.schemaValidate(artifact, input.artifact_type);
    });
    if (!schema.ok || schema.value === false) {
      await emit("ValidationFailed", { stage: "schema_validation" });
      return reject("schema_invalid"); // never retry invalid schema
    }

    // 3+4. Rule-based + LLM Evaluation (via Evaluation Provider)
    await emit("EvaluationStarted");
    const provider: EvaluationProvider =
      evaluationRegistry.getProvider(input.provider) ??
      evaluationRegistry.defaultProvider();

    const evalStage = await runStage("rule_based_evaluation", () =>
      provider.evaluate({
        artifact,
        artifactType: input.artifact_type,
        context: input.context,
        thresholds: input.thresholds,
        correlationId: correlation_id,
      }),
    );
    if (!evalStage.ok) {
      await emit("EvaluationFailed", { stage: "evaluation", error: String(evalStage.error) });
      lastRecoverable = stages[stages.length - 1]?.recoverable ?? false;
      if (lastRecoverable && attempt < retry.max_attempts) continue;
      return reject("evaluation_failed");
    }
    // Trace the llm sub-stage as a marker for observability.
    stages.push({
      stage: "llm_evaluation",
      ok: true,
      duration_ms: 0,
      details: { delegated_to: evalStage.value.provider },
    });
    const evaluation = evalStage.value;

    // 5. Knowledge Graph Validation
    const kg = await runStage("knowledge_graph_validation", async () => {
      if (!hooks.knowledgeGraphValidate) return { ok: true } as const;
      return hooks.knowledgeGraphValidate(artifact, input.context);
    });
    if (!kg.ok || kg.value.ok === false) {
      const issues =
        kg.ok && "issues" in kg.value ? kg.value.issues : undefined;
      await emit("ValidationFailed", {
        stage: "knowledge_graph_validation",
        issues,
      });
      return reject("knowledge_graph_invalid");
    }

    // 6. Duplicate Detection
    const dup = await runStage("duplicate_detection", async () => {
      if (!hooks.duplicateDetect) return { duplicate: false } as const;
      return hooks.duplicateDetect(artifact, input.context);
    });
    if (!dup.ok) {
      lastRecoverable = stages[stages.length - 1]?.recoverable ?? false;
      if (lastRecoverable && attempt < retry.max_attempts) continue;
      return reject("duplicate_detection_failed");
    }
    if (dup.value.duplicate) {
      return reject("duplicate_artifact");
    }

    // 7. Quality Aggregation (already inside evaluation.overallScore)
    stages.push({
      stage: "quality_aggregation",
      ok: true,
      duration_ms: 0,
      details: {
        overall_score: evaluation.overallScore,
        confidence: evaluation.confidence,
      },
    });

    // 8. Decision
    const decision = mapDecision(evaluation.decision);
    stages.push({ stage: "decision", ok: true, duration_ms: 0, details: { decision } });
    await emit("EvaluationCompleted", {
      decision,
      overall_score: evaluation.overallScore,
    });

    if (decision === "Retry" && attempt < retry.max_attempts) {
      continue;
    }

    // 9. Persistence
    let persistedId = artifact_id;
    if (
      decision === "Approved" ||
      decision === "ApprovedWithWarnings" ||
      decision === "ManualReview"
    ) {
      const persist = await runStage("persistence", async () => {
        if (!hooks.persist) return { id: artifact_id };
        return hooks.persist({
          artifact,
          artifact_type: input.artifact_type,
          evaluation,
          decision,
        });
      });
      if (!persist.ok) {
        return reject("persistence_failed");
      }
      persistedId = persist.value.id;
    }

    // 10. Event Publication
    stages.push({ stage: "event_publication", ok: true, duration_ms: 0 });
    if (decision === "Approved" || decision === "ApprovedWithWarnings") {
      await emit("ArtifactApproved", { persisted_id: persistedId });
      if (hooks.knowledgeGraphValidate) {
        await emit("KnowledgeGraphUpdated", { artifact_id: persistedId });
      }
    } else if (decision === "Reject") {
      await emit("ArtifactRejected");
    }

    const audit = finalizeAudit({
      execution_id, workflow_id, correlation_id,
      artifact_id: persistedId,
      agent: input.agent, artifact_type: input.artifact_type,
      provider: evaluation.provider,
      model: input.context?.generationModel,
      prompt_version: input.context?.promptVersion,
      schema_version: input.context?.schemaVersion,
      started,
      retry_count: attempt - 1,
      quality_score: evaluation.overallScore,
      decision, stages, evaluation,
    });

    return {
      execution_id,
      workflow_id,
      correlation_id,
      decision,
      artifact_id: persistedId,
      artifact,
      evaluation,
      audit,
      events,
    };
  }

  // Retries exhausted → Escalate
  await emit("EvaluationFailed", { reason: "retries_exhausted" });
  const audit = finalizeAudit({
    execution_id, workflow_id, correlation_id, artifact_id,
    agent: input.agent, artifact_type: input.artifact_type,
    provider: input.provider ?? "unknown",
    started, retry_count: retry.max_attempts,
    quality_score: 0, decision: "Escalate", stages,
  });
  return {
    execution_id,
    workflow_id,
    correlation_id,
    decision: "Escalate",
    artifact_id,
    audit,
    events,
  };

  // ----- inner helpers -----
  function finalizeAudit(a: Omit<OrchestrationAudit, "timestamp" | "latency_ms" | "cost_usd"> & {
    started: number;
    evaluation?: EvaluationResponse;
  }): OrchestrationAudit {
    return {
      execution_id: a.execution_id,
      workflow_id: a.workflow_id,
      correlation_id: a.correlation_id,
      artifact_id: a.artifact_id,
      agent: a.agent,
      artifact_type: a.artifact_type,
      provider: a.provider,
      model: a.model,
      prompt_version: a.prompt_version,
      schema_version: a.schema_version,
      timestamp: new Date().toISOString(),
      retry_count: a.retry_count,
      latency_ms: Date.now() - a.started,
      cost_usd: a.evaluation?.cost_usd ?? 0,
      quality_score: a.quality_score,
      decision: a.decision,
      stages: a.stages,
      evaluation: a.evaluation,
    };
  }

  function reject(reason: string): OrchestrateArtifactResult {
    const audit = finalizeAudit({
      execution_id, workflow_id, correlation_id, artifact_id,
      agent: input.agent, artifact_type: input.artifact_type,
      provider: input.provider ?? "unknown",
      started, retry_count: attempt - 1,
      quality_score: 0, decision: "Reject", stages,
    });
    void emit("ArtifactRejected", { reason });
    return {
      execution_id,
      workflow_id,
      correlation_id,
      decision: "Reject",
      artifact_id,
      audit,
      events,
    };
  }
}
