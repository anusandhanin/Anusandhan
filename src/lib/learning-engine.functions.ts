// Thin RPC wrappers around the Learning Intelligence Engine.
// All business logic lives in src/lib/learning-intelligence.server.ts.
// Route files and components import ONLY from this module.
//
// Per tanstack-serverfn-splitting: the `.server` module is imported
// dynamically inside handler bodies so it never leaks into client bundles.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  LearningActivityInput,
  LearningQuestionEvent,
  LearningSource,
} from "@/lib/learning-intelligence.server";

type Ctx = { supabase: SupabaseClient; userId: string };

// Re-export input types so existing callers keep working
export type IngestQuestion = LearningQuestionEvent;
export type IngestAttemptInput = LearningActivityInput;

/* ============ Ingestion ============ */

export const ingestAttemptEvents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown): LearningActivityInput => {
    const d = raw as LearningActivityInput;
    if (!d || typeof d !== "object") throw new Error("Invalid input");
    if (!d.attempt_id || typeof d.attempt_id !== "string") throw new Error("attempt_id required");
    if (!Array.isArray(d.questions)) throw new Error("questions required");
    if (!d.source) d.source = "mock" as LearningSource;
    return d;
  })
  .handler(async ({ data, context }) => {
    const { createLearningEngine } = await import("@/lib/learning-intelligence.server");
    const engine = createLearningEngine(context as Ctx);
    return engine.recordActivity(data);
  });

/* ============ Orchestration ============ */

export const classifyPendingEvents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { createLearningEngine } = await import("@/lib/learning-intelligence.server");
    return createLearningEngine(context as Ctx).classifyPending();
  });

export const updateStudentProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { createLearningEngine } = await import("@/lib/learning-intelligence.server");
    return createLearningEngine(context as Ctx).updateProfile();
  });

export const generateInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { createLearningEngine } = await import("@/lib/learning-intelligence.server");
    return createLearningEngine(context as Ctx).generateInsights();
  });

export const generateRecoveryPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { createLearningEngine } = await import("@/lib/learning-intelligence.server");
    return createLearningEngine(context as Ctx).generateRecoveryPlan();
  });

/* ============ Reads ============ */

export const getStudentProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { createLearningEngine } = await import("@/lib/learning-intelligence.server");
    return createLearningEngine(context as Ctx).getProfile();
  });

export const getLearningInsights = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { createLearningEngine } = await import("@/lib/learning-intelligence.server");
    return createLearningEngine(context as Ctx).getInsights();
  });

export const getRecoveryPlan = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { createLearningEngine } = await import("@/lib/learning-intelligence.server");
    return createLearningEngine(context as Ctx).getRecoveryPlan();
  });

export const getWeakTopics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { createLearningEngine } = await import("@/lib/learning-intelligence.server");
    return createLearningEngine(context as Ctx).getWeakTopics();
  });

export const getRecommendations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { createLearningEngine } = await import("@/lib/learning-intelligence.server");
    return createLearningEngine(context as Ctx).getRecommendations();
  });

export const getLearningTimeline = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { createLearningEngine } = await import("@/lib/learning-intelligence.server");
    return createLearningEngine(context as Ctx).getTimeline();
  });

/* ============ Mistake Book & Hub aggregate (kept for Phase 2 UI) ============ */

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

export type LearningHubData = {
  overview: {
    total_events: number; questions_attempted: number;
    correct: number; wrong: number; skipped: number; bookmarked: number;
    streak_days: number; last_activity_at: string | null;
  };
  weak_topics: Array<{ subject: string | null; topic: string | null; mistakes: number }>;
  strong_topics: Array<{ subject: string | null; topic: string | null; correct: number }>;
  confidence: { hc_correct: number; hc_wrong: number; lc_correct: number; lc_wrong: number };
  time: {
    avg_seconds: number | null; fastest_seconds: number | null; slowest_seconds: number | null;
    by_subject: Array<{ subject: string | null; avg_seconds: number; total_seconds: number }>;
  };
  timeline: Array<{ day: string; source: string; count: number }>;
  recent: Array<{
    id: string; event_type: string; outcome: string | null;
    subject: string | null; topic: string | null; source: string | null;
    occurred_at: string; duration_seconds: number | null; mock_name: string | null;
  }>;
};

export const getLearningHub = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<LearningHubData> => {
    const { supabase, userId } = context as Ctx;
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

    const days = new Set(events.map((e) => (e.occurred_at || "").slice(0, 10)).filter(Boolean));
    let streak = 0;
    const day = new Date();
    for (;;) {
      const key = day.toISOString().slice(0, 10);
      if (days.has(key)) { streak++; day.setUTCDate(day.getUTCDate() - 1); } else break;
    }

    const wrongByTopic = new Map<string, { subject: string | null; topic: string | null; mistakes: number }>();
    for (const e of questionEvents) {
      if (e.outcome !== "WRONG") continue;
      const key = `${e.subject ?? ""}|${e.topic ?? ""}`;
      const cur = wrongByTopic.get(key) ?? { subject: e.subject, topic: e.topic, mistakes: 0 };
      cur.mistakes++; wrongByTopic.set(key, cur);
    }
    const weak_topics = [...wrongByTopic.values()].sort((a, b) => b.mistakes - a.mistakes).slice(0, 10);

    const rightByTopic = new Map<string, { subject: string | null; topic: string | null; correct: number }>();
    for (const e of questionEvents) {
      if (e.outcome !== "CORRECT") continue;
      const key = `${e.subject ?? ""}|${e.topic ?? ""}`;
      const cur = rightByTopic.get(key) ?? { subject: e.subject, topic: e.topic, correct: 0 };
      cur.correct++; rightByTopic.set(key, cur);
    }
    const strong_topics = [...rightByTopic.values()].sort((a, b) => b.correct - a.correct).slice(0, 10);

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

    const timelineMap = new Map<string, { day: string; source: string; count: number }>();
    const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
    for (const e of events) {
      const t = new Date(e.occurred_at).getTime();
      if (t < cutoff) continue;
      const dkey = e.occurred_at.slice(0, 10);
      const src = e.source ?? "other";
      const key = `${dkey}|${src}`;
      const cur = timelineMap.get(key) ?? { day: dkey, source: src, count: 0 };
      cur.count++; timelineMap.set(key, cur);
    }
    const timeline = [...timelineMap.values()].sort((a, b) => b.day.localeCompare(a.day));

    const recent = events.slice(0, 25).map((e) => ({
      id: e.id, event_type: e.event_type, outcome: e.outcome, subject: e.subject, topic: e.topic,
      source: e.source, occurred_at: e.occurred_at, duration_seconds: e.duration_seconds, mock_name: e.mock_name,
    }));

    return {
      overview: {
        total_events: events.length, questions_attempted: questionEvents.length,
        correct, wrong, skipped, bookmarked, streak_days: streak,
        last_activity_at: events[0]?.occurred_at ?? null,
      },
      weak_topics, strong_topics,
      confidence: { hc_correct, hc_wrong, lc_correct, lc_wrong },
      time: { avg_seconds, fastest_seconds, slowest_seconds, by_subject },
      timeline, recent,
    };
  });
