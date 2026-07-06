// Raman Brain — Intelligence Engine hook & Next-Best-Action.
// Reads the server-cached raman_priority_scores + get_raman_next_best_action RPC,
// and exposes a lightweight recompute trigger for callers to fire after learning events.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export type PriorityFactors = {
  mastery: number;
  mastery_gap: number;
  decay: number;
  mistakes: number;
  mistake_load: number;
  exam_weight: number;
  accuracy_gap: number;
  attempts: number;
  last_practiced: string | null;
};

export type PriorityScore = {
  concept_id: string;
  score: number;
  confidence: number;
  factors: PriorityFactors;
  computed_at: string;
  concept: { id: string; title: string; subject: string; chapter: string | null; slug: string };
};

export type NextBestAction =
  | { ok: false; reason: string; message: string }
  | {
      ok: true;
      action: "practice_mistakes" | "study_notes" | "review_flashcards" | "retry_quiz" | "advance";
      to: string;
      label: string;
      why: string;
      concept: { id: string; title: string; subject: string; chapter: string | null; slug: string };
      score: number;
      confidence: number;
      factors: PriorityFactors;
    };

const NBA_KEY = (uid: string) => ["raman-next-best-action", uid];
const TOP_KEY = (uid: string) => ["raman-top-priorities", uid];

/** The single most valuable next action for the student, sourced from real data. */
export function useNextBestAction() {
  const { user } = useAuth();
  return useQuery<NextBestAction | null>({
    queryKey: user ? NBA_KEY(user.id) : ["raman-next-best-action", "anon"],
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_raman_next_best_action" as never);
      if (error) throw error;
      return (data as unknown as NextBestAction) ?? null;
    },
  });
}

/** Ranked list of top-priority concepts (score DESC). */
export function useTopPriorities(limit = 5) {
  const { user } = useAuth();
  return useQuery<PriorityScore[]>({
    queryKey: user ? [...TOP_KEY(user.id), limit] : ["raman-top-priorities", "anon", limit],
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("raman_priority_scores")
        .select("concept_id, score, confidence, factors, computed_at, concepts:concept_id!inner(id, title, subject, chapter, slug)")
        .eq("user_id", user!.id)
        .order("score", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data ?? []).map((r: any) => ({
        concept_id: r.concept_id,
        score: Number(r.score),
        confidence: Number(r.confidence),
        factors: r.factors as PriorityFactors,
        computed_at: r.computed_at,
        concept: r.concepts,
      }));
    },
  });
}

/** Trigger a fresh score recomputation. Call after quizzes / big learning events. */
export function useRecomputePriorities() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("compute_raman_priority_scores" as never);
      if (error) throw error;
      return true;
    },
    onSuccess: () => {
      if (!user) return;
      qc.invalidateQueries({ queryKey: NBA_KEY(user.id) });
      qc.invalidateQueries({ queryKey: TOP_KEY(user.id) });
    },
  });
}
