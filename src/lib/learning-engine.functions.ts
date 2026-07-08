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

/* ============ Learning Hub aggregate (Phase 2) ============ */

export type LearningHubData = {
  overview: {
    total_events: number;
    questions_attempted: number;
    correct: number;
    wrong: number;
    skipped: number;
    bookmarked: number;
    streak_days: number;
    last_activity_at: string | null;
  };
  weak_topics: Array<{ subject: string | null; topic: string | null; mistakes: number }>;
  strong_topics: Array<{ subject: string | null; topic: string | null; correct: number }>;
  confidence: {
    hc_correct: number; hc_wrong: number; lc_correct: number; lc_wrong: number;
  };
  time: {
    avg_seconds: number | null;
    fastest_seconds: number | null;
    slowest_seconds: number | null;
    by_subject: Array<{ subject: string | null; avg_seconds: number; total_seconds: number }>;
  };
  timeline: Array<{ day: string; source: string; count: number }>;
  recent: Array<{
    id: string;
    event_type: string;
    outcome: string | null;
    subject: string | null;
    topic: string | null;
    source: string | null;
    occurred_at: string;
    duration_seconds: number | null;
    mock_name: string | null;
  }>;
};

export const getLearningHub = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<LearningHubData> => {
    const { supabase, userId } = context as Ctx;

    // Pull a bounded window of raw events; aggregate in-memory (cheap and simple).
    const { data: rows, error } = await supabase
      .from("learning_events")
      .select("id,event_type,outcome,subject,topic,source,occurred_at,duration_seconds,mock_name,confidence,metadata")
      .eq("user_id", userId)
      .order("occurred_at", { ascending: false })
      .limit(2000);
    if (error) throw new Error(error.message);
    const events = rows ?? [];

    const questionEvents = events.filter((e) => ["CORRECT", "WRONG", "SKIPPED"].includes(e.outcome ?? ""));
    const correct = questionEvents.filter((e) => e.outcome === "CORRECT").length;
    const wrong = questionEvents.filter((e) => e.outcome === "WRONG").length;
    const skipped = questionEvents.filter((e) => e.outcome === "SKIPPED").length;
    const bookmarked = events.filter((e) => e.event_type === "BOOKMARKED").length;

    // Streak: distinct days with any activity, walking back from most recent.
    const days = new Set(events.map((e) => (e.occurred_at || "").slice(0, 10)).filter(Boolean));
    let streak = 0;
    const day = new Date();
    for (;;) {
      const key = day.toISOString().slice(0, 10);
      if (days.has(key)) { streak++; day.setUTCDate(day.getUTCDate() - 1); }
      else break;
    }

    // Weak topics
    const wrongByTopic = new Map<string, { subject: string | null; topic: string | null; mistakes: number }>();
    for (const e of questionEvents) {
      if (e.outcome !== "WRONG") continue;
      const key = `${e.subject ?? ""}|${e.topic ?? ""}`;
      const cur = wrongByTopic.get(key) ?? { subject: e.subject, topic: e.topic, mistakes: 0 };
      cur.mistakes++;
      wrongByTopic.set(key, cur);
    }
    const weak_topics = [...wrongByTopic.values()].sort((a, b) => b.mistakes - a.mistakes).slice(0, 10);

    // Strong topics
    const rightByTopic = new Map<string, { subject: string | null; topic: string | null; correct: number }>();
    for (const e of questionEvents) {
      if (e.outcome !== "CORRECT") continue;
      const key = `${e.subject ?? ""}|${e.topic ?? ""}`;
      const cur = rightByTopic.get(key) ?? { subject: e.subject, topic: e.topic, correct: 0 };
      cur.correct++;
      rightByTopic.set(key, cur);
    }
    const strong_topics = [...rightByTopic.values()].sort((a, b) => b.correct - a.correct).slice(0, 10);

    // Confidence matrix (numeric confidence: high>=0.75, low<=0.4)
    let hc_correct = 0, hc_wrong = 0, lc_correct = 0, lc_wrong = 0;
    for (const e of questionEvents) {
      const c = typeof e.confidence === "number" ? e.confidence : null;
      if (c === null) continue;
      const hi = c >= 0.75, lo = c <= 0.4;
      if (e.outcome === "CORRECT" && hi) hc_correct++;
      if (e.outcome === "WRONG" && hi) hc_wrong++;
      if (e.outcome === "CORRECT" && lo) lc_correct++;
      if (e.outcome === "WRONG" && lo) lc_wrong++;
    }

    // Time overview
    const times = questionEvents.map((e) => e.duration_seconds || 0).filter((t) => t > 0);
    const avg_seconds = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;
    const fastest_seconds = times.length ? Math.min(...times) : null;
    const slowest_seconds = times.length ? Math.max(...times) : null;
    const timeBySubject = new Map<string, { subject: string | null; total: number; count: number }>();
    for (const e of questionEvents) {
      if (!e.duration_seconds) continue;
      const key = e.subject ?? "(unspecified)";
      const cur = timeBySubject.get(key) ?? { subject: e.subject, total: 0, count: 0 };
      cur.total += e.duration_seconds; cur.count++;
      timeBySubject.set(key, cur);
    }
    const by_subject = [...timeBySubject.values()]
      .map((v) => ({ subject: v.subject, avg_seconds: Math.round(v.total / v.count), total_seconds: v.total }))
      .sort((a, b) => b.total_seconds - a.total_seconds)
      .slice(0, 8);

    // Timeline: last 14 days, grouped by day + source
    const timelineMap = new Map<string, { day: string; source: string; count: number }>();
    const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
    for (const e of events) {
      const t = new Date(e.occurred_at).getTime();
      if (t < cutoff) continue;
      const day = e.occurred_at.slice(0, 10);
      const src = e.source ?? "other";
      const key = `${day}|${src}`;
      const cur = timelineMap.get(key) ?? { day, source: src, count: 0 };
      cur.count++;
      timelineMap.set(key, cur);
    }
    const timeline = [...timelineMap.values()].sort((a, b) => b.day.localeCompare(a.day));

    // Recent activity (drop metadata for smaller payload)
    const recent = events.slice(0, 25).map((e) => ({
      id: e.id, event_type: e.event_type, outcome: e.outcome, subject: e.subject, topic: e.topic,
      source: e.source, occurred_at: e.occurred_at, duration_seconds: e.duration_seconds, mock_name: e.mock_name,
    }));

    return {
      overview: {
        total_events: events.length,
        questions_attempted: questionEvents.length,
        correct, wrong, skipped, bookmarked,
        streak_days: streak,
        last_activity_at: events[0]?.occurred_at ?? null,
      },
      weak_topics, strong_topics,
      confidence: { hc_correct, hc_wrong, lc_correct, lc_wrong },
      time: { avg_seconds, fastest_seconds, slowest_seconds, by_subject },
      timeline, recent,
    };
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
