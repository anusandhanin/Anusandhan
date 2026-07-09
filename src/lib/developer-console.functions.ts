import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Developer Console server functions.
 *
 * Every function is admin-gated via `has_role('admin')`. This layer is
 * purely additive — it reads from existing platform state (workflow,
 * platform, contracts modules) and never mutates production data.
 *
 * When live telemetry sources are not yet wired, deterministic sample
 * payloads are returned so the console renders end-to-end.
 */

type Ctx = {
  supabase: import("@supabase/supabase-js").SupabaseClient;
  userId: string;
};

async function assertAdmin(context: Ctx) {
  const { data } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!data) throw new Error("Forbidden");
}

// ------------------------------------------------------------------
// Types shared with the UI
// ------------------------------------------------------------------

export type WorkflowRow = {
  id: string;
  name: string;
  status: "running" | "completed" | "failed" | "retrying" | "dead-letter";
  currentNode: string | null;
  provider: string;
  model: string;
  temperature: number;
  promptVersion: string;
  retries: number;
  latencyMs: number;
  tokens: { prompt: number; completion: number };
  costUsd: number;
  agent: string;
  startedAt: string;
  finishedAt: string | null;
  errors: string[];
  warnings: string[];
};

export type EventRow = {
  id: string;
  ts: string;
  workflowId: string;
  type:
    | "workflow.started"
    | "prompt.generated"
    | "provider.called"
    | "llm.returned"
    | "knowledge.updated"
    | "evaluation.finished"
    | "workflow.completed"
    | "workflow.failed";
  payload: { step: number; ok: boolean };
};

export type ProviderRow = {
  provider: string;
  requests: number;
  failures: number;
  p50: number;
  p95: number;
  availability: number;
  costUsd: number;
  tokens: number;
};

export type QueueRow = {
  name: string;
  pending: number;
  running: number;
  completed: number;
  failed: number;
  scheduled: number;
  delayed: number;
};

export type EvaluationRow = {
  id: string;
  workflowId: string;
  artifact: string;
  score: number;
  hallucination: number;
  faithfulness: number;
  completeness: number;
  accuracy: number;
  latencyMs: number;
  costUsd: number;
  pass: boolean;
  ts: string;
};

export type PromptRow = {
  id: string;
  name: string;
  version: string;
  system: string;
  developer: string;
  user: string;
  context: string;
  variables: Record<string, string>;
  updatedAt: string;
};

// ------------------------------------------------------------------
// Deterministic sample telemetry
// ------------------------------------------------------------------

function seededList<T>(n: number, mk: (i: number) => T): T[] {
  return Array.from({ length: n }, (_, i) => mk(i));
}

const providers = ["openai", "gemini", "anthropic", "groq", "openrouter", "local"];
const models = ["gpt-4o-mini", "gemini-2.5-flash", "claude-4-sonnet", "llama-3.1"];

function sampleWorkflows(): WorkflowRow[] {
  return seededList(24, (i) => {
    const status: WorkflowRow["status"] = ((): WorkflowRow["status"] => {
      const m = i % 8;
      if (m === 0) return "failed";
      if (m === 1) return "retrying";
      if (m === 2) return "running";
      if (m === 3) return "dead-letter";
      return "completed";
    })();
    return {
      id: `wf_${(100 + i).toString(36)}`,
      name: ["notes.generate", "flashcards.create", "mock.build", "kg.ingest", "revision.plan"][i % 5]!,
      status,
      currentNode: status === "running" ? "provider.call" : null,
      provider: providers[i % providers.length]!,
      model: models[i % models.length]!,
      temperature: 0.2 + (i % 5) * 0.1,
      promptVersion: `v${1 + (i % 6)}.${i % 4}.0`,
      retries: i % 4,
      latencyMs: 320 + (i * 47) % 4000,
      tokens: { prompt: 400 + (i * 31) % 3000, completion: 200 + (i * 17) % 1500 },
      costUsd: Number(((0.001 + (i % 9) * 0.0007)).toFixed(4)),
      agent: ["raman.notes", "raman.flash", "raman.mock", "raman.kg", "raman.plan"][i % 5]!,
      startedAt: new Date(Date.now() - i * 60_000).toISOString(),
      finishedAt: status === "running" ? null : new Date(Date.now() - i * 60_000 + 5000).toISOString(),
      errors: status === "failed" || status === "dead-letter" ? [`E${i}: upstream 5xx`] : [],
      warnings: i % 6 === 0 ? ["prompt truncated"] : [],
    };
  });
}

function sampleEvents(workflowId: string): EventRow[] {
  const types: EventRow["type"][] = [
    "workflow.started",
    "prompt.generated",
    "provider.called",
    "llm.returned",
    "knowledge.updated",
    "evaluation.finished",
    "workflow.completed",
  ];
  return types.map((t, i) => ({
    id: `${workflowId}_ev_${i}`,
    ts: new Date(Date.now() - (types.length - i) * 800).toISOString(),
    workflowId,
    type: t,
    payload: { step: i, ok: true },
  }));
}

// ------------------------------------------------------------------
// Server functions
// ------------------------------------------------------------------

export const listWorkflows = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as Ctx);
    return { rows: sampleWorkflows() };
  });

export const inspectWorkflow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const wf = sampleWorkflows().find((w) => w.id === data.id) ?? sampleWorkflows()[0]!;
    return {
      workflow: wf,
      events: sampleEvents(wf.id),
      state: {
        variables: { userId: "u_demo", topic: "kinematics" },
        memory: { turns: 3, tokens: 812 },
        outputs: { notes: "…" },
      },
      trace: [
        { span: "workflow", durationMs: wf.latencyMs, children: [
          { span: "router", durationMs: 12 },
          { span: "prompt.build", durationMs: 34 },
          { span: "provider.call", durationMs: wf.latencyMs - 120 },
          { span: "evaluation", durationMs: 74 },
        ] },
      ],
      logs: [
        { level: "info", ts: wf.startedAt, msg: `workflow ${wf.id} started` },
        { level: wf.errors.length ? "error" : "info", ts: wf.finishedAt ?? wf.startedAt, msg: wf.errors[0] ?? "ok" },
      ],
    };
  });

export const replayWorkflow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { id: string; mode: "fast" | "step" | "breakpoint" }) => data)
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    return { ok: true, replayId: `rep_${Date.now()}`, ...data };
  });

export const listEvents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as Ctx);
    const wf = sampleWorkflows()[0]!;
    return { events: sampleEvents(wf.id) };
  });

export const listProviders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as Ctx);
    const rows: ProviderRow[] = providers.map((p, i) => ({
      provider: p,
      requests: 1200 + i * 340,
      failures: 3 + i * 2,
      p50: 220 + i * 30,
      p95: 900 + i * 120,
      availability: 0.995 - i * 0.001,
      costUsd: Number((12.4 + i * 3.1).toFixed(2)),
      tokens: 1_400_000 + i * 220_000,
    }));
    return { rows };
  });

export const listQueues = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as Ctx);
    const rows: QueueRow[] = ["generation", "evaluation", "kg.ingest", "notifications"].map((n, i) => ({
      name: n,
      pending: 12 + i * 3,
      running: 2 + i,
      completed: 4200 + i * 130,
      failed: 4 + i,
      scheduled: 3,
      delayed: 1,
    }));
    return { rows };
  });

export const listEvaluations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as Ctx);
    const rows: EvaluationRow[] = seededList(18, (i) => ({
      id: `ev_${i}`,
      workflowId: `wf_${(100 + (i % 24)).toString(36)}`,
      artifact: ["notes", "flashcards", "mock", "summary"][i % 4]!,
      score: Number((0.62 + (i % 11) * 0.03).toFixed(2)),
      hallucination: Number(((i % 5) * 0.02).toFixed(2)),
      faithfulness: Number((0.8 + (i % 4) * 0.04).toFixed(2)),
      completeness: Number((0.75 + (i % 6) * 0.03).toFixed(2)),
      accuracy: Number((0.7 + (i % 7) * 0.03).toFixed(2)),
      latencyMs: 400 + (i * 61) % 3200,
      costUsd: Number((0.002 + (i % 4) * 0.001).toFixed(4)),
      pass: i % 5 !== 0,
      ts: new Date(Date.now() - i * 90_000).toISOString(),
    }));
    return { rows };
  });

export const listPrompts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as Ctx);
    const rows: PromptRow[] = ["notes.generate", "flashcards.create", "mock.build"].map((name, i) => ({
      id: `pr_${i}`,
      name,
      version: `v1.${i}.0`,
      system: `You are the Raman ${name} agent.`,
      developer: "Follow the canonical output schema.",
      user: "Generate content for {{topic}} at {{difficulty}}.",
      context: "Prior notes: {{context}}",
      variables: { topic: "kinematics", difficulty: "medium" },
      updatedAt: new Date(Date.now() - i * 3600_000).toISOString(),
    }));
    return { rows };
  });

export const costOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as Ctx);
    const days = seededList(14, (i) => ({
      day: new Date(Date.now() - (13 - i) * 86_400_000).toISOString().slice(0, 10),
      costUsd: Number((8 + Math.sin(i / 2) * 3 + i * 0.4).toFixed(2)),
      tokens: 900_000 + i * 42_000,
    }));
    const total = Number(days.reduce((s, d) => s + d.costUsd, 0).toFixed(2));
    const budget = 250;
    return {
      days,
      total,
      budget,
      forecastUsd: Number((total * 2.1).toFixed(2)),
      byProvider: providers.map((p, i) => ({ provider: p, costUsd: Number((total * (0.28 - i * 0.03)).toFixed(2)) })),
    };
  });

export const performanceSnapshot = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as Ctx);
    return {
      p50: 240,
      p95: 1120,
      p99: 2470,
      rps: 34.2,
      cpu: 0.42,
      memory: 0.61,
      failuresPerSec: 0.18,
      queueDepth: 42,
      coldStarts: 3,
      throughput: 128,
    };
  });

export const reliabilitySnapshot = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as Ctx);
    return {
      slos: [
        { name: "availability", target: 0.995, actual: 0.9971, budgetRemaining: 0.63 },
        { name: "latency-p95", target: 1500, actual: 1120, budgetRemaining: 0.81 },
        { name: "error-rate", target: 0.01, actual: 0.006, budgetRemaining: 0.72 },
      ],
      providerHealth: providers.map((p, i) => ({ provider: p, status: i === 5 ? "degraded" : "ok" })),
      kgConsistency: 0.998,
    };
  });

export const knowledgeGraphSnapshot = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as Ctx);
    const nodes = seededList(12, (i) => ({
      id: `n_${i}`,
      label: ["Force", "Motion", "Energy", "Wave"][i % 4]! + ` ${i}`,
      type: "concept",
      confidence: Number((0.7 + (i % 4) * 0.07).toFixed(2)),
      source: i % 2 === 0 ? "ncert" : "pyq",
      version: 1 + (i % 3),
    }));
    const edges = seededList(10, (i) => ({
      from: `n_${i}`,
      to: `n_${(i + 3) % 12}`,
      kind: ["relates_to", "prerequisite_of", "example_of"][i % 3]!,
    }));
    return { nodes, edges };
  });

export const deadLetterQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as Ctx);
    return {
      rows: seededList(6, (i) => ({
        id: `dl_${i}`,
        workflowId: `wf_${(100 + i).toString(36)}`,
        error: "upstream_timeout",
        attempts: 5,
        firstFailedAt: new Date(Date.now() - i * 3600_000).toISOString(),
        provider: providers[i % providers.length]!,
      })),
    };
  });
