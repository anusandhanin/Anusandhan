/**
 * Diagnostics (P8).
 *
 * Read-only, dependency-free aggregator that inspects the additive
 * subsystems installed by P2 (signal wiring), P4c (localStorage mirror),
 * P6 (event observability), and P7 (KG integration) and returns a single
 * health/status snapshot. Also runs a lightweight end-to-end probe by
 * invoking `runStudyFlow` (P5) with a synthetic user + chapter.
 *
 * Nothing here mutates producer state or persistence; every call is safe
 * to run at any time from a debug panel or a test.
 */
import { isSignalWiringInstalled } from "@/lib/signal-wiring";
import { isLocalStorageMirrorInstalled } from "@/lib/persistence/local-mirror";
import {
  getObservabilitySnapshot,
  listTraces,
} from "@/lib/observability/event-observability";
import {
  getKnowledgeGraphSnapshot,
  isKnowledgeGraphIntegrationInstalled,
  listTopConcepts,
  listEdges,
} from "@/lib/kg-integration";
import { runStudyFlow, type StudyFlowResult } from "@/lib/e2e-flow";

export type SubsystemStatus = {
  name: string;
  ok: boolean;
  detail?: string;
  metrics?: Record<string, unknown>;
};

export type DiagnosticsSnapshot = {
  generated_at: string;
  overall_ok: boolean;
  subsystems: SubsystemStatus[];
  observability: ReturnType<typeof getObservabilitySnapshot>;
  knowledge_graph: {
    summary: ReturnType<typeof getKnowledgeGraphSnapshot>;
    top_concepts: ReturnType<typeof listTopConcepts>;
    top_edges: ReturnType<typeof listEdges>;
  };
  recent_traces: ReturnType<typeof listTraces>;
};

export function getDiagnosticsSnapshot(): DiagnosticsSnapshot {
  const observability = getObservabilitySnapshot();
  const kgSummary = getKnowledgeGraphSnapshot();

  const subsystems: SubsystemStatus[] = [
    {
      name: "signal-wiring",
      ok: isSignalWiringInstalled(),
      detail: isSignalWiringInstalled() ? "installed" : "not installed",
    },
    {
      name: "localStorage-mirror",
      ok: isLocalStorageMirrorInstalled(),
      detail: isLocalStorageMirrorInstalled() ? "installed" : "not installed",
    },
    {
      name: "event-observability",
      ok: observability.total >= 0,
      metrics: {
        total: observability.total,
        categories: Object.keys(observability.by_category).length,
      },
    },
    {
      name: "kg-integration",
      ok: isKnowledgeGraphIntegrationInstalled(),
      metrics: {
        concepts: kgSummary.concept_count,
        chapters: kgSummary.chapter_count,
        edges: kgSummary.edge_count,
        touches: kgSummary.total_touches,
      },
    },
  ];

  return {
    generated_at: new Date().toISOString(),
    overall_ok: subsystems.every((s) => s.ok),
    subsystems,
    observability,
    knowledge_graph: {
      summary: kgSummary,
      top_concepts: listTopConcepts(10),
      top_edges: listEdges(20),
    },
    recent_traces: listTraces(20),
  };
}

export type DiagnosticsProbeResult = {
  ok: boolean;
  duration_ms: number;
  flow: StudyFlowResult;
  errors: string[];
};

/**
 * Runs a synthetic end-to-end flow via `runStudyFlow` and reports
 * whether every producer/consumer link fired.
 */
export async function runDiagnosticsProbe(
  opts: {
    user_id?: string;
    chapter_id?: string;
    concept_id?: string;
    surface?: "classroom" | "home" | "exam-hub" | "reader";
  } = {},
): Promise<DiagnosticsProbeResult> {
  const started = Date.now();
  const errors: string[] = [];
  let flow: StudyFlowResult;
  try {
    flow = await runStudyFlow({
      user_id: opts.user_id ?? `diagnostic_${Date.now()}`,
      chapter_id: opts.chapter_id ?? `diag_chapter_${Date.now()}`,
      concept_id: opts.concept_id ?? `diag_concept_${Date.now()}`,
      surface: opts.surface ?? "home",
      minutes: 1,
    });
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
    flow = {
      correlation_id: "",
      steps: [],
      observed_event_categories: [],
      recommendations_count: 0,
      duration_ms: Date.now() - started,
    };
  }

  for (const step of flow.steps ?? []) {
    if (!step.ok) errors.push(`${step.step}: ${typeof step.detail === "string" ? step.detail : "failed"}`);
  }

  return {
    ok: errors.length === 0,
    duration_ms: Date.now() - started,
    flow,
    errors,
  };
}
