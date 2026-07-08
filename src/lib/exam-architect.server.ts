// Exam Architect — orchestration pipeline (server-only).
//
// The pipeline is composed of independently invocable stages. Each stage
// receives a `PipelineContext` and returns a partial intelligence patch
// plus stage telemetry (duration, cached, tokens, provenance).
//
// AI stages call the Lovable AI Gateway directly via fetch and expect
// JSON-mode responses from `google/gemini-3-flash-preview`.

import { z } from "zod";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";

export const PROMPT_VERSION = "architect/v1.1";
export const SOURCE_MODEL = "google/gemini-3-flash-preview";

async function callGateway(apiKey: string, prompt: string, schemaHint: string): Promise<{ json: any; tokens?: number }> {
  const res = await fetch(GATEWAY_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
    },
    body: JSON.stringify({
      model: SOURCE_MODEL,
      messages: [
        { role: "system", content: `You return ONLY a valid JSON object matching this shape: ${schemaHint}. No prose, no markdown fences.` },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) throw new Error(`Gateway ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const raw = data?.choices?.[0]?.message?.content ?? "{}";
  return { json: JSON.parse(raw), tokens: data?.usage?.total_tokens };
}


export type Provenance = {
  source: "official" | "ai-derived" | "pyq-analysis" | "manual" | "inferred" | "architect";
  confidence: number;
  updated_at: string;
  version: number;
};

export type StageName =
  | "load_exam"
  | "load_syllabus"
  | "load_pyqs"
  | "load_notifications"
  | "load_previous"
  | "syllabus_graph"
  | "topic_metadata"
  | "pyq_intelligence"
  | "knowledge_graph"
  | "roadmaps"
  | "books_resources"
  | "analytics"
  | "recommendations"
  | "validate"
  | "persist"
  | "embed";

export type StageResult = {
  stage: StageName;
  status: "ok" | "cached" | "skipped" | "failed";
  ms: number;
  cached: boolean;
  tokens?: number;
  patch?: Record<string, unknown>;
  error?: string;
};

export type PipelineContext = {
  examId: string;
  exam: any;
  subjects: any[];
  chapters: any[];
  topics: any[];
  pyqStats: any[];
  notifications: any[];
  previous: any | null;
  patch: Record<string, unknown>;
  results: StageResult[];
  scope: PipelineScope;
  version: number;
};

export type PipelineScope =
  | "full"
  | "pyq_refresh"
  | "books_refresh"
  | "notification_change"
  | "recommendations_only";

// -------- Cache policy per scope --------
const REGEN_MATRIX: Record<PipelineScope, Set<StageName>> = {
  full: new Set([
    "syllabus_graph",
    "topic_metadata",
    "pyq_intelligence",
    "knowledge_graph",
    "roadmaps",
    "books_resources",
    "analytics",
    "recommendations",
  ]),
  pyq_refresh: new Set(["pyq_intelligence", "analytics", "recommendations"]),
  books_refresh: new Set(["books_resources"]),
  notification_change: new Set(["recommendations"]),
  recommendations_only: new Set(["recommendations"]),
};

export function shouldRegen(stage: StageName, scope: PipelineScope): boolean {
  return REGEN_MATRIX[scope]?.has(stage) ?? false;
}

// -------- Provenance helper --------
export function stamp<T extends Record<string, unknown>>(
  data: T,
  source: Provenance["source"],
  confidence: number,
  version: number,
): T & { source: Provenance } {
  return {
    ...data,
    source: {
      source,
      confidence: Math.max(0, Math.min(1, confidence)),
      updated_at: new Date().toISOString(),
      version,
    },
  };
}

// -------- Timer --------
async function time<T>(fn: () => Promise<T>): Promise<[T, number]> {
  const t0 = Date.now();
  const out = await fn();
  return [out, Date.now() - t0];
}

// ============================================================================
// STAGES
// ============================================================================

export async function stageSyllabusGraph(ctx: PipelineContext): Promise<StageResult> {
  if (!shouldRegen("syllabus_graph", ctx.scope) && ctx.previous?.syllabus_graph) {
    return {
      stage: "syllabus_graph",
      status: "cached",
      ms: 0,
      cached: true,
      patch: { syllabus_graph: ctx.previous.syllabus_graph },
    };
  }

  const [graph, ms] = await time(async () => {
    // Build canonical graph directly from DB hierarchy — deterministic, no LLM.
    const nodes = [
      ...ctx.subjects.map((s) => ({
        key: `subject:${s.id}`,
        type: "subject",
        label: s.name,
        weightage: s.weightage,
      })),
      ...ctx.chapters.map((c) => ({
        key: `chapter:${c.id}`,
        type: "chapter",
        label: c.name,
        subject_id: c.subject_id,
        importance: c.importance,
        weightage: c.weightage,
      })),
      ...ctx.topics.map((t) => ({
        key: `topic:${t.id}`,
        type: "topic",
        label: t.name,
        chapter_id: t.chapter_id,
      })),
    ];
    return stamp(
      { nodes, edges_source: "hierarchy", node_count: nodes.length },
      "architect",
      0.99,
      ctx.version,
    );
  });

  return { stage: "syllabus_graph", status: "ok", ms, cached: false, patch: { syllabus_graph: graph } };
}

export async function stagePyqIntelligence(ctx: PipelineContext): Promise<StageResult> {
  if (!shouldRegen("pyq_intelligence", ctx.scope) && ctx.previous?.pyq_intelligence) {
    return {
      stage: "pyq_intelligence",
      status: "cached",
      ms: 0,
      cached: true,
      patch: { pyq_intelligence: ctx.previous.pyq_intelligence },
    };
  }

  const [intel, ms] = await time(async () => {
    // Aggregate pyq_yearly_stats by chapter/topic
    const byTopic = new Map<string, { count: number; years: number[] }>();
    for (const s of ctx.pyqStats) {
      if (!s.topic_id) continue;
      const key = `topic:${s.topic_id}`;
      const prev = byTopic.get(key) ?? { count: 0, years: [] };
      prev.count += Number(s.question_count ?? 0);
      if (s.year) prev.years.push(s.year);
      byTopic.set(key, prev);
    }
    const topics = Array.from(byTopic.entries()).map(([key, v]) => {
      const years = v.years.sort();
      const recent = years.filter((y) => y >= new Date().getFullYear() - 3).length;
      const older = years.length - recent;
      const trend = recent > older ? "increasing" : recent < older ? "decreasing" : "stable";
      return {
        node_key: key,
        appearances: v.count,
        years,
        trend,
        expected_probability: Math.min(1, v.count / Math.max(1, years.length || 1) / 10),
      };
    });
    return stamp(
      { topics, total_analyzed: ctx.pyqStats.length },
      "pyq-analysis",
      topics.length > 0 ? 0.85 : 0.4,
      ctx.version,
    );
  });

  return {
    stage: "pyq_intelligence",
    status: "ok",
    ms,
    cached: false,
    patch: { pyq_intelligence: intel },
  };
}

// -------- AI-driven stages --------

const RecommendationsSchema = z.object({
  must_do_chapters: z.array(z.string()).max(20),
  neglected_chapters: z.array(z.string()).max(20),
  study_order: z.array(z.string()).max(30),
  low_effort_high_return: z.array(z.string()).max(15),
  weak_area_alerts: z.array(z.string()).max(10),
  suggested_daily_hours: z.number().min(0).max(24),
  expected_score_range: z.object({ min: z.number(), max: z.number() }).partial(),
  confidence: z.number().min(0).max(1),
});

export async function stageRecommendations(ctx: PipelineContext): Promise<StageResult> {
  if (!shouldRegen("recommendations", ctx.scope) && ctx.previous?.ai_recommendations) {
    return {
      stage: "recommendations",
      status: "cached",
      ms: 0,
      cached: true,
      patch: { ai_recommendations: ctx.previous.ai_recommendations },
    };
  }

  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) {
    return {
      stage: "recommendations",
      status: "skipped",
      ms: 0,
      cached: false,
      error: "LOVABLE_API_KEY missing",
    };
  }

  try {
    const [out, ms] = await time(async () => {
      const chapterList = ctx.chapters
        .slice(0, 60)
        .map((c) => `${c.name} (importance:${c.importance ?? "?"}, weightage:${c.weightage ?? "?"})`)
        .join("\n");
      const prompt = `You are Exam Architect for "${ctx.exam.name}" (${ctx.exam.authority ?? "unknown authority"}).

Generate deterministic study recommendations from this chapter list:
${chapterList}

Rules:
- Never invent facts. If uncertain, keep confidence low.
- Return exact chapter names from the list; do not paraphrase.
- study_order must be logically dependent (foundations first).`;
      const { json } = await callGateway(
        apiKey,
        prompt,
        `{ must_do_chapters:string[], neglected_chapters:string[], study_order:string[], low_effort_high_return:string[], weak_area_alerts:string[], suggested_daily_hours:number, expected_score_range:{min?:number,max?:number}, confidence:number }`,
      );
      return RecommendationsSchema.parse(json);
    });

    const stamped = stamp(out, "ai-derived", out.confidence ?? 0.7, ctx.version);
    return {
      stage: "recommendations",
      status: "ok",
      ms,
      cached: false,
      patch: { ai_recommendations: stamped },
    };
  } catch (e: any) {
    return {
      stage: "recommendations",
      status: "failed",
      ms: 0,
      cached: false,
      error: String(e?.message ?? e),
    };
  }
}


const RoadmapSchema = z.object({
  plans: z.array(
    z.object({
      duration_days: z.number(),
      phases: z.array(
        z.object({
          name: z.string(),
          days: z.number(),
          focus: z.array(z.string()),
          daily_targets: z.array(z.string()),
        }),
      ),
      revision_cadence: z.string(),
      mock_schedule: z.string(),
    }),
  ),
  confidence: z.number().min(0).max(1),
});

export async function stageRoadmaps(ctx: PipelineContext): Promise<StageResult> {
  if (!shouldRegen("roadmaps", ctx.scope) && ctx.previous?.roadmaps) {
    return {
      stage: "roadmaps",
      status: "cached",
      ms: 0,
      cached: true,
      patch: { roadmaps: ctx.previous.roadmaps },
    };
  }
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) {
    return { stage: "roadmaps", status: "skipped", ms: 0, cached: false, error: "LOVABLE_API_KEY missing" };
  }
  try {
    const [out, ms] = await time(async () => {
      const prompt = `Build 30, 60, 90, 180, and 365-day preparation roadmaps for "${ctx.exam.name}".
Subjects: ${ctx.subjects.map((s) => s.name).join(", ")}.
Each plan must have phases with daily targets and a revision cadence.`;
      const { json } = await callGateway(
        apiKey,
        prompt,
        `{ plans:[{duration_days:number, phases:[{name,days,focus:string[],daily_targets:string[]}], revision_cadence:string, mock_schedule:string}], confidence:number }`,
      );
      return RoadmapSchema.parse(json);
    });

    return {
      stage: "roadmaps",
      status: "ok",
      ms,
      cached: false,
      patch: { roadmaps: stamp(out, "ai-derived", out.confidence ?? 0.7, ctx.version) },
    };
  } catch (e: any) {
    return { stage: "roadmaps", status: "failed", ms: 0, cached: false, error: String(e?.message ?? e) };
  }
}

// -------- Deterministic knowledge graph edges --------
export function buildGraphEdges(ctx: PipelineContext): Array<{
  from_node_key: string;
  to_node_key: string;
  from_node_type: string;
  to_node_type: string;
  relation_type: string;
  weight: number;
  confidence: number;
  source: string;
}> {
  const edges: any[] = [];
  // NEXT_TOPIC / PREVIOUS_TOPIC within each chapter based on sort_order
  const byChapter = new Map<string, any[]>();
  for (const t of ctx.topics) {
    const arr = byChapter.get(t.chapter_id) ?? [];
    arr.push(t);
    byChapter.set(t.chapter_id, arr);
  }
  for (const [chapterId, list] of byChapter) {
    list.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    for (let i = 0; i < list.length - 1; i++) {
      edges.push({
        from_node_key: `topic:${list[i].id}`,
        to_node_key: `topic:${list[i + 1].id}`,
        from_node_type: "topic",
        to_node_type: "topic",
        relation_type: "NEXT_TOPIC",
        weight: 1,
        confidence: 0.95,
        source: "architect",
      });
      edges.push({
        from_node_key: `topic:${list[i + 1].id}`,
        to_node_key: `topic:${list[i].id}`,
        from_node_type: "topic",
        to_node_type: "topic",
        relation_type: "PREVIOUS_TOPIC",
        weight: 1,
        confidence: 0.95,
        source: "architect",
      });
    }
    // RELATED — all topics in same chapter
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        edges.push({
          from_node_key: `topic:${list[i].id}`,
          to_node_key: `topic:${list[j].id}`,
          from_node_type: "topic",
          to_node_type: "topic",
          relation_type: "RELATED",
          weight: 0.6,
          confidence: 0.7,
          source: "architect",
          metadata: { via_chapter: chapterId },
        });
      }
    }
  }
  return edges;
}

// -------- Validation --------
export type ValidationReport = {
  ok: boolean;
  errors: string[];
  warnings: string[];
};

export function validateIntelligence(ctx: PipelineContext): ValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const patch: any = ctx.patch;

  if (!ctx.exam?.name) errors.push("exam.name missing");
  if (!ctx.subjects.length) warnings.push("no subjects in hierarchy");

  const g = patch.syllabus_graph;
  if (g && Array.isArray(g.nodes)) {
    const keys = new Set(g.nodes.map((n: any) => n.key));
    if (keys.size !== g.nodes.length) errors.push("duplicate nodes in syllabus_graph");
    // orphan topics — every topic must chain to chapter present in hierarchy
    const chapterIds = new Set(ctx.chapters.map((c) => c.id));
    for (const t of ctx.topics) {
      if (!chapterIds.has(t.chapter_id)) errors.push(`orphan topic ${t.id}`);
    }
  } else {
    errors.push("syllabus_graph missing");
  }

  return { ok: errors.length === 0, errors, warnings };
}

// -------- Confidence aggregate --------
export function aggregateConfidence(results: StageResult[]): number {
  const contributions = results
    .filter((r) => r.status === "ok" && r.patch)
    .map((r) => {
      const p: any = Object.values(r.patch!)[0];
      return typeof p?.source?.confidence === "number" ? p.source.confidence : 0.8;
    });
  if (!contributions.length) return 0.5;
  return Number((contributions.reduce((a, b) => a + b, 0) / contributions.length).toFixed(3));
}
