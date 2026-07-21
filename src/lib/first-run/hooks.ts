/**
 * First-Run — hooks.
 *
 * `useFirstRunState` returns a memoised projection over existing signals.
 * All counts are `head:true, count:"exact"` so we never fetch rows —
 * cheap, RLS-safe, no schema changes.
 */

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { deriveMilestones } from "./milestones";
import type { FirstRunCounts, FirstRunState } from "./types";

const EMPTY_COUNTS: FirstRunCounts = {
  notes: 0,
  flashcards: 0,
  quizAttempts: 0,
  ramanMessages: 0,
  pdfs: 0,
  sessions: 0,
  currentStreak: 0,
};

async function countRows(table: string, userId: string, column = "user_id"): Promise<number> {
  const { count } = await supabase
    // Table list is validated at build via generated types; keep as `as never` for the loose signature.
    .from(table as never)
    .select("*", { count: "exact", head: true })
    .eq(column, userId);
  return count ?? 0;
}

export function useFirstRunState(): FirstRunState {
  const { user } = useAuth();

  const { data } = useQuery({
    queryKey: ["first-run-state", user?.id],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => {
      const uid = user!.id;

      const [
        profile,
        notes,
        flashcards,
        quizAttempts,
        ramanMessages,
        pdfs,
        sessions,
        streak,
      ] = await Promise.all([
        supabase.from("profiles").select("created_at").eq("id", uid).maybeSingle(),
        countRows("ai_notes", uid),
        countRows("ai_flashcards", uid),
        countRows("ai_quiz_attempts", uid),
        countRows("raman_messages", uid),
        countRows("pdf_documents", uid),
        countRows("learning_sessions", uid),
        supabase.from("user_streaks").select("current_streak").eq("user_id", uid).maybeSingle(),
      ]);

      const created = profile.data?.created_at ? new Date(profile.data.created_at) : new Date();
      const counts: FirstRunCounts = {
        notes,
        flashcards,
        quizAttempts,
        ramanMessages,
        pdfs,
        sessions,
        currentStreak: Number(streak.data?.current_streak ?? 0),
      };
      return { createdAt: created.toISOString(), counts };
    },
  });

  return useMemo(() => {
    const counts = data?.counts ?? EMPTY_COUNTS;
    const createdAt = data?.createdAt ? new Date(data.createdAt) : new Date();
    const dayMs = 24 * 60 * 60 * 1000;
    const daysSinceSignup = Math.max(
      0,
      Math.floor((Date.now() - createdAt.getTime()) / dayMs),
    );
    const planDayIndex = Math.min(daysSinceSignup, 6);
    const inFirstWeek = daysSinceSignup < 8;

    const successCompleted = {
      generate_note: counts.notes > 0,
      ask_raman: counts.ramanMessages > 0,
      upload_pdf: counts.pdfs > 0,
      create_flashcards: counts.flashcards > 0,
      solve_quiz: counts.quizAttempts > 0,
    } as const;

    const anyDone = Object.values(successCompleted).some(Boolean);

    return {
      daysSinceSignup,
      planDayIndex,
      isFresh: !anyDone,
      inFirstWeek,
      counts,
      successCompleted,
      milestonesUnlocked: deriveMilestones(counts),
    };
  }, [data]);
}

/** Convenience — should the first-run panel render for this user? */
export function shouldShowFirstRun(state: FirstRunState): boolean {
  if (state.inFirstWeek) return true;
  const done = Object.values(state.successCompleted).filter(Boolean).length;
  return done < 3;
}
