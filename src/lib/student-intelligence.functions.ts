// Slice 2.3 — Student Intelligence Layer (SIL).
//
// Single server-side aggregator that composes the already-shipped
// Performance Intelligence RPCs, the Recommendation Engine, and the
// Exam Profile into ONE snapshot every module can read. No new schema,
// no duplicated analytics — pure composition.
//
// Every module (Dashboard, Raman, Planner, Revision, Studios, Mocks…)
// should consume `getStudentIntelligence()` instead of re-querying
// individual RPCs. New feature surfaces plug in by extending this
// aggregator, not by adding parallel state.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { PerformanceSnapshot, TopicRow } from "@/lib/performance.functions";
import type { Recommendation } from "@/lib/recommendations.functions";

export type RevisionItem = {
  concept_id: string;
  title: string;
  subject: string | null;
  chapter: string | null;
  mastery: number | null;
  last_practiced_at: string | null;
  due_bucket: "overdue" | "today" | "tomorrow" | "later";
};

export type StudentIntelligence = {
  generated_at: string;
  identity: {
    user_id: string;
    exam_slug: string | null;
    target_year: number | null;
    preferred_language: string | null;
    daily_study_minutes: number | null;
    preparation_level: string | null;
  } | null;
  performance: PerformanceSnapshot;
  mastery: {
    weak: TopicRow[];
    strong: TopicRow[];
    recently_improved: TopicRow[];
    recently_declined: TopicRow[];
  };
  revision: {
    overdue: RevisionItem[];
    due_today: RevisionItem[];
    due_tomorrow: RevisionItem[];
    queue_size: number;
  };
  recommendations: Recommendation[];
  meta: { schema_version: 1 };
};

function bucketise(row: TopicRow): RevisionItem["due_bucket"] {
  const iso = row.last_practiced_at ?? null;
  if (!iso) return "later";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days >= 14) return "overdue";
  if (days >= 7) return "today";
  if (days >= 5) return "tomorrow";
  return "later";
}

export const getStudentIntelligence = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<StudentIntelligence> => {
    const sb = context.supabase;
    const userId = context.userId as string;

    const [snapRes, weakRes, strongRes, profRes] = await Promise.all([
      sb.rpc("get_performance_snapshot" as never, {} as never),
      sb.rpc("get_weak_topics" as never, { _limit: 10 } as never),
      sb.rpc("get_strong_topics" as never, { _limit: 10 } as never),
      sb.from("profiles").select("learner_profile").eq("id", userId).maybeSingle(),
    ]);

    const performance = (snapRes.data ?? {}) as PerformanceSnapshot;
    const weak = ((weakRes.data ?? []) as TopicRow[]).filter(Boolean);
    const strong = ((strongRes.data ?? []) as TopicRow[]).filter(Boolean);

    // Revision queue derived from weak topics + staleness — no new table.
    const revisionRows: RevisionItem[] = weak.map((w) => ({
      concept_id: w.concept_id,
      title: w.title,
      subject: w.subject,
      chapter: w.chapter,
      mastery: w.mastery,
      last_practiced_at: w.last_practiced_at ?? null,
      due_bucket: bucketise(w),
    }));

    const overdue = revisionRows.filter((r) => r.due_bucket === "overdue");
    const due_today = revisionRows.filter((r) => r.due_bucket === "today");
    const due_tomorrow = revisionRows.filter((r) => r.due_bucket === "tomorrow");

    // Reuse the Recommendation Engine as the single source of "next actions".
    const { getRecommendations } = await import("@/lib/recommendations.functions");
    let recommendations: Recommendation[] = [];
    try {
      recommendations = await (getRecommendations as unknown as () => Promise<Recommendation[]>)();
    } catch {
      recommendations = [];
    }

    const learner = ((profRes.data?.learner_profile ?? {}) as Record<string, unknown>) || {};
    const num = (v: unknown) => (typeof v === "number" ? v : v ? Number(v) : null);
    const str = (v: unknown) => (typeof v === "string" && v ? v : null);

    return {
      generated_at: new Date().toISOString(),
      identity: {
        user_id: userId,
        exam_slug: str(learner.exam ?? learner.target_exam),
        target_year: num(learner.target_year),
        preferred_language: str(learner.language ?? learner.preferred_language),
        daily_study_minutes: num(learner.daily_minutes ?? learner.daily_study_minutes),
        preparation_level: str(learner.level ?? learner.preparation_level),
      },
      performance,
      mastery: {
        weak,
        strong,
        recently_improved: strong.slice(0, 3),
        recently_declined: weak.slice(0, 3),
      },
      revision: {
        overdue,
        due_today,
        due_tomorrow,
        queue_size: overdue.length + due_today.length + due_tomorrow.length,
      },
      recommendations,
      meta: { schema_version: 1 },
    };
  });
