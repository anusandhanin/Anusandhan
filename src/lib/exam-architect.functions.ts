// Exam Architect — server functions surface.
//
// Public reads: getLatestExamIntelligence, getExamVersion, listExamVersions,
// compareExamVersions, getKnowledgeGraph — callable from any consumer
// (Raman, Planner, Quiz Studio, Mock Studio, Document Reader, Analytics).
//
// Admin-only writes: runExamArchitect (orchestrates the pipeline and
// persists a new immutable version), promoteExamVersion, rollbackExamVersion.
//
// The heavy pipeline lives in `./exam-architect.server` and is loaded
// dynamically inside handlers to keep it out of client bundles.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { z } from "zod";

function publicClient() {
  return createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { storage: undefined, persistSession: false, autoRefreshToken: false } },
  );
}

// -------- READS (public) --------

export const getLatestExamIntelligence = createServerFn({ method: "GET" })
  .inputValidator((i: unknown) => z.object({ examId: z.string().uuid() }).parse(i))
  .handler(async ({ data }) => {
    const sb = publicClient();
    const { data: row, error } = await sb
      .from("exam_intelligence")
      .select("*")
      .eq("exam_id", data.examId)
      .eq("is_latest", true)
      .maybeSingle();
    if (error) throw error;
    return row;
  });

export const getExamVersion = createServerFn({ method: "GET" })
  .inputValidator((i: unknown) =>
    z.object({ examId: z.string().uuid(), version: z.number().int() }).parse(i),
  )
  .handler(async ({ data }) => {
    const sb = publicClient();
    const { data: row, error } = await sb
      .from("exam_intelligence")
      .select("*")
      .eq("exam_id", data.examId)
      .eq("version", data.version)
      .maybeSingle();
    if (error) throw error;
    return row;
  });

export const listExamVersions = createServerFn({ method: "GET" })
  .inputValidator((i: unknown) => z.object({ examId: z.string().uuid() }).parse(i))
  .handler(async ({ data }) => {
    const sb = publicClient();
    const { data: rows, error } = await sb
      .from("exam_intelligence")
      .select("id, version, status, is_latest, confidence_score, prompt_version, source_model, generated_at, published_at")
      .eq("exam_id", data.examId)
      .order("version", { ascending: false });
    if (error) throw error;
    return rows ?? [];
  });

export const compareExamVersions = createServerFn({ method: "GET" })
  .inputValidator((i: unknown) =>
    z.object({ examId: z.string().uuid(), a: z.number().int(), b: z.number().int() }).parse(i),
  )
  .handler(async ({ data }) => {
    const sb = publicClient();
    const { data: rows, error } = await sb
      .from("exam_intelligence")
      .select("*")
      .eq("exam_id", data.examId)
      .in("version", [data.a, data.b]);
    if (error) throw error;
    const a = rows?.find((r) => r.version === data.a) ?? null;
    const b = rows?.find((r) => r.version === data.b) ?? null;
    const keys = [
      "basic_details",
      "eligibility",
      "selection_process",
      "exam_pattern",
      "syllabus_graph",
      "topic_metadata",
      "pyq_intelligence",
      "knowledge_graph",
      "roadmaps",
      "analytics",
      "ai_recommendations",
      "books",
      "resources",
      "current_affairs",
    ] as const;
    const diff = keys.map((k) => ({
      field: k,
      changed: JSON.stringify((a as any)?.[k] ?? {}) !== JSON.stringify((b as any)?.[k] ?? {}),
    }));
    return { a, b, diff };
  });

export const getKnowledgeGraph = createServerFn({ method: "GET" })
  .inputValidator((i: unknown) =>
    z
      .object({ examId: z.string().uuid(), relations: z.array(z.string()).optional() })
      .parse(i),
  )
  .handler(async ({ data }) => {
    const sb = publicClient();
    let q = sb.from("exam_knowledge_graph").select("*").eq("exam_id", data.examId);
    if (data.relations?.length) q = q.in("relation_type", data.relations);
    const { data: rows, error } = await q;
    if (error) throw error;
    return rows ?? [];
  });

// -------- WRITES (admin-only) --------

const RunInput = z.object({
  examId: z.string().uuid(),
  scope: z
    .enum(["full", "pyq_refresh", "books_refresh", "notification_change", "recommendations_only"])
    .default("full"),
  triggerReason: z.string().max(120).optional(),
});

export const runExamArchitect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => RunInput.parse(i))
  .handler(async ({ data, context }) => {
    // Authorize admin
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const pipeline = await import("./exam-architect.server");

    // Load exam + hierarchy
    const [{ data: exam }, { data: subjects }, { data: chapters }, { data: topics }, { data: pyqStats }, { data: notifications }, { data: previousRow }] = await Promise.all([
      supabaseAdmin.from("exams").select("*").eq("id", data.examId).maybeSingle(),
      supabaseAdmin.from("exam_subjects").select("*").eq("exam_id", data.examId),
      supabaseAdmin.from("exam_chapters").select("*, exam_subjects!inner(exam_id)").eq("exam_subjects.exam_id", data.examId),
      supabaseAdmin
        .from("exam_topics")
        .select("*, exam_chapters!inner(subject_id, exam_subjects!inner(exam_id))")
        .eq("exam_chapters.exam_subjects.exam_id", data.examId),
      supabaseAdmin.from("pyq_yearly_stats").select("*").eq("exam_id", data.examId),
      supabaseAdmin.from("exam_notifications").select("*").eq("exam_id", data.examId).order("created_at", { ascending: false }).limit(5),
      supabaseAdmin
        .from("exam_intelligence")
        .select("*")
        .eq("exam_id", data.examId)
        .eq("is_latest", true)
        .maybeSingle(),
    ]);

    if (!exam) throw new Error("Exam not found");

    // Determine next version
    const { data: maxRow } = await supabaseAdmin
      .from("exam_intelligence")
      .select("version")
      .eq("exam_id", data.examId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    const nextVersion = (maxRow?.version ?? 0) + 1;

    // Open audit run
    const { data: runRow } = await supabaseAdmin
      .from("exam_architect_runs")
      .insert({
        exam_id: data.examId,
        triggered_by: context.userId,
        trigger_reason: data.triggerReason ?? data.scope,
        status: "running",
        model: pipeline.SOURCE_MODEL,
        prompt_version: pipeline.PROMPT_VERSION,
      })
      .select("id")
      .single();
    const runId = runRow!.id;
    const startedAt = Date.now();

    // Build context
    const ctx: any = {
      examId: data.examId,
      exam,
      subjects: subjects ?? [],
      chapters: chapters ?? [],
      topics: topics ?? [],
      pyqStats: pyqStats ?? [],
      notifications: notifications ?? [],
      previous: previousRow,
      patch: {},
      results: [],
      scope: data.scope,
      version: nextVersion,
    };

    // Execute stages
    const stages = [
      pipeline.stageSyllabusGraph,
      pipeline.stagePyqIntelligence,
      pipeline.stageRecommendations,
      pipeline.stageRoadmaps,
    ];
    for (const fn of stages) {
      const r = await fn(ctx);
      ctx.results.push(r);
      if (r.patch) Object.assign(ctx.patch, r.patch);
    }

    // Deterministic knowledge graph edges
    const edges = pipeline.buildGraphEdges(ctx);
    ctx.patch.knowledge_graph = {
      edge_count: edges.length,
      relations: Array.from(new Set(edges.map((e) => e.relation_type))),
    };

    // Validate
    const validation = pipeline.validateIntelligence(ctx);
    const cacheHits = ctx.results.filter((r: any) => r.cached).length;
    const cacheMisses = ctx.results.filter((r: any) => !r.cached && r.status === "ok").length;
    const totalTokens = ctx.results.reduce((s: number, r: any) => s + (r.tokens ?? 0), 0);
    const runtimeMs = Date.now() - startedAt;

    if (!validation.ok) {
      await supabaseAdmin
        .from("exam_architect_runs")
        .update({
          status: "failed",
          stages: ctx.results,
          cache_hits: cacheHits,
          cache_misses: cacheMisses,
          validation_errors: validation.errors,
          total_tokens: totalTokens,
          total_runtime_ms: runtimeMs,
          completed_at: new Date().toISOString(),
          error: validation.errors.join("; "),
        })
        .eq("id", runId);
      return { ok: false, runId, validation };
    }

    // Persist new immutable version (draft)
    const confidence = pipeline.aggregateConfidence(ctx.results);
    const { data: intel } = await supabaseAdmin
      .from("exam_intelligence")
      .insert({
        exam_id: data.examId,
        version: nextVersion,
        prompt_version: pipeline.PROMPT_VERSION,
        source_model: pipeline.SOURCE_MODEL,
        status: "draft",
        confidence_score: confidence,
        basic_details: ctx.patch.basic_details ?? {},
        eligibility: ctx.patch.eligibility ?? {},
        selection_process: ctx.patch.selection_process ?? {},
        exam_pattern: ctx.patch.exam_pattern ?? {},
        syllabus_graph: ctx.patch.syllabus_graph ?? {},
        topic_metadata: ctx.patch.topic_metadata ?? {},
        pyq_intelligence: ctx.patch.pyq_intelligence ?? {},
        knowledge_graph: ctx.patch.knowledge_graph ?? {},
        roadmaps: ctx.patch.roadmaps ?? {},
        analytics: ctx.patch.analytics ?? {},
        ai_recommendations: ctx.patch.ai_recommendations ?? {},
        books: ctx.patch.books ?? {},
        resources: ctx.patch.resources ?? {},
        current_affairs: ctx.patch.current_affairs ?? {},
        validation_report: validation,
        metadata: { scope: data.scope, run_id: runId },
        created_by: context.userId,
      })
      .select("*")
      .single();

    // Persist knowledge graph edges
    if (edges.length && intel) {
      const chunks = edges.map((e) => ({
        ...e,
        intelligence_id: intel.id,
        exam_id: data.examId,
      }));
      // Insert in batches of 500
      for (let i = 0; i < chunks.length; i += 500) {
        await supabaseAdmin.from("exam_knowledge_graph").insert(chunks.slice(i, i + 500));
      }
    }

    // Auto-promote to latest (published)
    if (intel) {
      await supabaseAdmin.rpc("promote_exam_intelligence", { _intelligence_id: intel.id });
    }

    await supabaseAdmin
      .from("exam_architect_runs")
      .update({
        status: "succeeded",
        intelligence_id: intel?.id,
        generated_version: nextVersion,
        stages: ctx.results,
        cache_hits: cacheHits,
        cache_misses: cacheMisses,
        total_tokens: totalTokens,
        total_runtime_ms: runtimeMs,
        completed_at: new Date().toISOString(),
        output_summary: {
          confidence,
          edge_count: edges.length,
          stage_count: ctx.results.length,
        },
      })
      .eq("id", runId);

    return { ok: true, runId, version: nextVersion, intelligenceId: intel?.id, confidence };
  });

export const promoteExamVersion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ intelligenceId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");
    const { data: promoted, error } = await context.supabase.rpc("promote_exam_intelligence", {
      _intelligence_id: data.intelligenceId,
    });
    if (error) throw error;
    return { ok: true, intelligenceId: promoted };
  });

export const rollbackExamVersion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ examId: z.string().uuid(), targetVersion: z.number().int() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");
    const { data: rolled, error } = await context.supabase.rpc("rollback_exam_intelligence", {
      _exam_id: data.examId,
      _target_version: data.targetVersion,
    });
    if (error) throw error;
    return { ok: true, intelligenceId: rolled };
  });

export const listArchitectRuns = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ examId: z.string().uuid().optional() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");
    let q = context.supabase
      .from("exam_architect_runs")
      .select("*")
      .order("started_at", { ascending: false })
      .limit(50);
    if (data.examId) q = q.eq("exam_id", data.examId);
    const { data: rows, error } = await q;
    if (error) throw error;
    return rows ?? [];
  });
