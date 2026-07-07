// Performance Intelligence (2.2a) — thin server-fn wrappers on top of the
// SQL RPCs. Reuses `user_concept_mastery` as the single source of truth.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type PerformanceSnapshot = {
  overall_accuracy: number;
  pyq: { sessions: number; correct: number; wrong: number; skipped: number; accuracy: number; avg_time_per_question: number };
  quiz: { attempts: number; correct: number; total: number; accuracy: number };
  exam_readiness: number;
  streak: { current: number; longest: number };
  study_time: { today_minutes: number; week_minutes: number; month_minutes: number };
  mastery: { mastered: number; progressing: number; weak: number; active_concepts: number; avg_score: number };
  subjects: Record<string, { mastery: number; concepts: number }>;
};

export type TopicRow = {
  concept_id: string;
  slug: string | null;
  title: string;
  subject: string | null;
  chapter: string | null;
  mastery: number | null;
  status: string | null;
  attempts: number | null;
  last_practiced_at?: string | null;
};

export const getPerformanceSnapshot = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PerformanceSnapshot> => {
    const { data, error } = await context.supabase.rpc("get_performance_snapshot" as never, {} as never);
    if (error) throw new Error(error.message);
    return (data ?? {}) as PerformanceSnapshot;
  });

export const getWeakTopics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { limit?: number } | undefined) => ({ limit: d?.limit ?? 5 }))
  .handler(async ({ context, data }): Promise<TopicRow[]> => {
    const { data: rows, error } = await context.supabase.rpc("get_weak_topics" as never, { _limit: data.limit } as never);
    if (error) throw new Error(error.message);
    return (rows ?? []) as TopicRow[];
  });

export const getStrongTopics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { limit?: number } | undefined) => ({ limit: d?.limit ?? 5 }))
  .handler(async ({ context, data }): Promise<TopicRow[]> => {
    const { data: rows, error } = await context.supabase.rpc("get_strong_topics" as never, { _limit: data.limit } as never);
    if (error) throw new Error(error.message);
    return (rows ?? []) as TopicRow[];
  });
