// Learning Engine — Phase 1: raw event ingestion + read APIs.
// - Ingestion is idempotent (learning_events.dedupe_key uniqueness).
// - Classification runs asynchronously via `learning_classification_queue`.
// - Never blocks mock submission.
//
// Per tanstack-serverfn-splitting: all helpers used by a handler live inside
// that handler.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Ctx = {
  supabase: import("@supabase/supabase-js").SupabaseClient;
  userId: string;
};

/* ============ Input shapes (validated at runtime) ============ */

export type IngestQuestion = {
  question_id?: string | null;
  subject?: string | null;
  chapter?: string | null;
  topic?: string | null;
  concept_id?: string | null;
  concept_name?: string | null;
  difficulty?: string | null;
  question_type?: string | null;
  question_source?: string | null; // 'pyq' | 'ai' | 'daily' | 'quiz'
  outcome: "CORRECT" | "WRONG" | "SKIPPED";
  is_bookmarked?: boolean;
  confidence?: "low" | "med" | "high" | null;
  time_spent_ms?: number | null;
  student_answer?: unknown;
  correct_answer?: unknown;
  prompt?: string | null;
  explanation?: string | null;
};

export type IngestAttemptInput = {
  attempt_id: string;
  source: "mock" | "quiz" | "daily" | "pyq";
  exam?: string | null;
  exam_year?: number | null;
  mock_name?: string | null;
  submitted_at?: string | null;
  questions: IngestQuestion[];
};

/* ============ Ingest ============ */

export const ingestAttemptEvents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown): IngestAttemptInput => {
    const d = raw as IngestAttemptInput;
    if (!d || typeof d !== "object") throw new Error("Invalid input");
    if (!d.attempt_id || typeof d.attempt_id !== "string") throw new Error("attempt_id required");
    if (!Array.isArray(d.questions)) throw new Error("questions required");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as Ctx;
    const occurredAt = data.submitted_at || new Date().toISOString();

    // Build rows. Threshold slow/fast if we have an average.
    const times = data.questions
      .map((q) => q.time_spent_ms || 0)
      .filter((t) => t > 0);
    const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;

    type Row = Record<string, unknown>;
    const rows: Row[] = [];

    for (let i = 0; i < data.questions.length; i++) {
      const q = data.questions[i];
      const baseKey = `${data.source}:${data.attempt_id}:${q.question_id ?? i}`;
      const timeMs = q.time_spent_ms || 0;
      const timeSec = Math.round(timeMs / 1000);
      const highConf = q.confidence === "high";
      const lowConf = q.confidence === "low";

      const push = (event_type: string, suffix: string, metaExtra: Record<string, unknown> = {}) => {
        rows.push({
          user_id: userId,
          event_type,
          source: data.source,
          outcome: q.outcome,
          subject: q.subject ?? null,
          chapter: q.chapter ?? null,
          topic: q.topic ?? null,
          concept_id: q.concept_id ?? null,
          concept_name: q.concept_name ?? null,
          difficulty: q.difficulty ?? null,
          confidence:
            q.confidence === "high" ? 0.9 : q.confidence === "med" ? 0.6 : q.confidence === "low" ? 0.3 : null,
          duration_seconds: timeSec || null,
          accuracy: q.outcome === "CORRECT" ? 1 : q.outcome === "WRONG" ? 0 : null,
          attempt_id: data.attempt_id,
          question_id: q.question_id ?? null,
          exam: data.exam ?? null,
          exam_year: data.exam_year ?? null,
          mock_name: data.mock_name ?? null,
          question_type: q.question_type ?? null,
          question_source: q.question_source ?? null,
          occurred_at: occurredAt,
          dedupe_key: `${baseKey}:${suffix}`,
          metadata: {
            prompt: q.prompt ?? null,
            explanation: q.explanation ?? null,
            student_answer: q.student_answer ?? null,
            correct_answer: q.correct_answer ?? null,
            confidence_label: q.confidence ?? null,
            ...metaExtra,
          },
        });
      };

      // Primary event per question
      push(q.outcome, "primary");

      // Secondary signals
      if (q.outcome === "WRONG" && highConf) push("HIGH_CONFIDENCE_WRONG", "hcw");
      if (q.outcome === "CORRECT" && lowConf) push("LOW_CONFIDENCE", "lcc");
      if (q.is_bookmarked) push("BOOKMARKED", "bm");
      if (avg > 0 && timeMs > avg * 1.6) push("SLOW_RESPONSE", "slow", { avg_ms: Math.round(avg) });
      if (avg > 0 && timeMs > 0 && timeMs < avg * 0.4) push("FAST_RESPONSE", "fast", { avg_ms: Math.round(avg) });
    }

    // Attempt-level summary event
    const wrongCount = data.questions.filter((q) => q.outcome === "WRONG").length;
    const skipCount = data.questions.filter((q) => q.outcome === "SKIPPED").length;
    const correctCount = data.questions.filter((q) => q.outcome === "CORRECT").length;
    rows.push({
      user_id: userId,
      event_type: data.source === "mock" ? "MOCK_COMPLETED" : `${data.source.toUpperCase()}_COMPLETED`,
      source: data.source,
      outcome: null,
      attempt_id: data.attempt_id,
      exam: data.exam ?? null,
      exam_year: data.exam_year ?? null,
      mock_name: data.mock_name ?? null,
      duration_seconds: Math.round(times.reduce((a, b) => a + b, 0) / 1000) || null,
      occurred_at: occurredAt,
      dedupe_key: `${data.source}:${data.attempt_id}:complete`,
      metadata: {
        correct: correctCount,
        wrong: wrongCount,
        skipped: skipCount,
        total: data.questions.length,
      },
    });

    // Upsert on dedupe_key to make ingestion idempotent
    const { data: inserted, error } = await supabase
      .from("learning_events")
      .upsert(rows, { onConflict: "user_id,dedupe_key", ignoreDuplicates: true })
      .select("id, event_type, outcome");

    if (error) {
      // Non-fatal for the caller — mock submit must never fail because of this
      return { ok: false, error: error.message, ingested: 0 };
    }

    // Queue wrong/skipped/HCW events for AI classification
    const eventsToClassify = (inserted || []).filter(
      (r) => r.outcome === "WRONG" || r.outcome === "SKIPPED" || r.event_type === "HIGH_CONFIDENCE_WRONG",
    );
    if (eventsToClassify.length) {
      await supabase.from("learning_classification_queue").upsert(
        eventsToClassify.map((r) => ({
          user_id: userId,
          event_id: r.id,
          attempt_id: data.attempt_id,
          status: "queued",
        })),
        { onConflict: "event_id", ignoreDuplicates: true },
      );
    }

    // Fire-and-forget profile touch (incremental, cheap)
    await supabase
      .from("student_profile")
      .upsert(
        {
          user_id: userId,
          events_processed: (inserted?.length ?? 0),
          last_event_at: occurredAt,
          last_updated: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );

    return { ok: true, ingested: inserted?.length ?? 0, queued: eventsToClassify.length };
  });

/* ============ Reads ============ */

export const getStudentProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as Ctx;
    const { data } = await supabase.from("student_profile").select("*").eq("user_id", userId).maybeSingle();
    return data ?? null;
  });

export const getMistakeBook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => {
    const d = (raw ?? {}) as { limit?: number; subject?: string; source?: string };
    return { limit: Math.min(Math.max(d.limit ?? 100, 1), 500), subject: d.subject, source: d.source };
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as Ctx;
    let q = supabase
      .from("learning_events")
      .select("*, learning_classifications(primary_reason,secondary_reasons,ai_explanation)")
      .eq("user_id", userId)
      .in("outcome", ["WRONG", "SKIPPED"])
      .order("occurred_at", { ascending: false })
      .limit(data.limit);
    if (data.subject) q = q.eq("subject", data.subject);
    if (data.source) q = q.eq("source", data.source);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const getLearningInsights = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as Ctx;
    const { data } = await supabase
      .from("learning_insights")
      .select("*")
      .eq("user_id", userId)
      .is("dismissed_at", null)
      .order("created_at", { ascending: false })
      .limit(50);
    return data ?? [];
  });

export const getRecoveryPlan = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as Ctx;
    const { data } = await supabase
      .from("recovery_tasks")
      .select("*")
      .eq("user_id", userId)
      .neq("status", "completed")
      .order("created_at", { ascending: false })
      .limit(100);
    return data ?? [];
  });
