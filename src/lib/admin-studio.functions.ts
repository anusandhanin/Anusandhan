// Admin Studio — aggregated platform metrics for the /admin/studio dashboard.
// Composition-first: reads existing tables (no new schema). Admin-only via
// has_role('admin'). Counts are HEAD requests where possible for speed.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Ctx = {
  supabase: import("@supabase/supabase-js").SupabaseClient;
  userId: string;
};

export type AdminOverview = {
  platform: {
    total_users: number;
    active_today: number;
    new_this_week: number;
    paid_users: number;
  };
  learning: {
    notes: number;
    flashcards: number;
    quizzes: number;
    pyq_sessions: number;
    mock_sessions: number;
    raman_messages: number;
    missions_completed: number;
  };
  content: {
    exams: number;
    subjects: number;
    chapters: number;
    concepts: number;
    learning_assets: number;
    pending_reviews: number;
  };
  health: {
    ai_requests_7d: number;
    ai_failures_7d: number;
    error_rate: number;
  };
};

async function count(
  supabase: Ctx["supabase"],
  table: string,
  filter?: (q: any) => any,
): Promise<number> {
  let q = supabase.from(table).select("id", { count: "exact", head: true });
  if (filter) q = filter(q);
  const { count: c } = await q;
  return c ?? 0;
}

export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminOverview> => {
    const { supabase, userId } = context as Ctx;
    const { data: role } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!role) throw new Error("Forbidden");

    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const [
      total_users,
      new_this_week,
      active_today,
      notes,
      flashcards,
      quizzes,
      pyq_sessions,
      mock_sessions,
      raman_messages,
      missions_completed,
      exams,
      subjects,
      chapters,
      concepts,
      learning_assets,
      pending_reviews,
      ai_requests_7d,
      ai_failures_7d,
    ] = await Promise.all([
      count(supabase, "profiles"),
      count(supabase, "profiles", (q) => q.gte("created_at", weekAgo)),
      count(supabase, "learning_events", (q) => q.gte("occurred_at", dayAgo)),
      count(supabase, "ai_notes"),
      count(supabase, "ai_flashcards"),
      count(supabase, "ai_generated_quizzes"),
      count(supabase, "pyq_practice_sessions"),
      count(supabase, "pyq_session_attempts"),
      count(supabase, "nova_messages"),
      count(supabase, "daily_missions", (q) => q.not("completed_at", "is", null)),
      count(supabase, "exams"),
      count(supabase, "subjects"),
      count(supabase, "chapters"),
      count(supabase, "concepts"),
      count(supabase, "learning_assets"),
      count(supabase, "learning_assets", (q) => q.eq("status", "needs_review")),
      count(supabase, "raman_analytics_events", (q) => q.gte("created_at", weekAgo)),
      count(supabase, "raman_analytics_events", (q) =>
        q.gte("created_at", weekAgo).eq("event_type", "error"),
      ),
    ]);

    const error_rate =
      ai_requests_7d > 0 ? Math.round((ai_failures_7d / ai_requests_7d) * 1000) / 10 : 0;

    return {
      platform: { total_users, active_today, new_this_week, paid_users: 0 },
      learning: {
        notes,
        flashcards,
        quizzes,
        pyq_sessions,
        mock_sessions,
        raman_messages,
        missions_completed,
      },
      content: {
        exams,
        subjects,
        chapters,
        concepts,
        learning_assets,
        pending_reviews,
      },
      health: { ai_requests_7d, ai_failures_7d, error_rate },
    };
  });

// Recent feedback tickets for the Feedback Center card.
export type FeedbackTicket = {
  id: string;
  kind: string;
  message: string;
  status: string | null;
  created_at: string;
};

export const listRecentFeedback = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FeedbackTicket[]> => {
    const { supabase, userId } = context as Ctx;
    const { data: role } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!role) throw new Error("Forbidden");
    const { data, error } = await supabase
      .from("beta_feedback")
      .select("id, kind, message, status, created_at")
      .order("created_at", { ascending: false })
      .limit(10);
    if (error) throw new Error(error.message);
    return (data ?? []) as FeedbackTicket[];
  });
