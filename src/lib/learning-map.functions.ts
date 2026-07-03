// Phase 11 — AI Learning Map server functions.
// Concept graph reads + mastery recompute + prerequisite checks.
// All calls scoped by RLS to the signed-in user.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export type ConceptStatus =
  | "not_started" | "learning" | "needs_revision" | "weak" | "mastered";

export type ConceptNode = {
  id: string;
  slug: string;
  title: string;
  subject: string;
  chapter: string | null;
  description: string | null;
  difficulty: number;
  importance: number;
  exam_weight: number;
  est_minutes: number;
};

export type ConceptEdge = {
  from_concept: string;
  to_concept: string;
  relation: "prerequisite" | "related" | "extends";
};

export type MasteryRow = {
  concept_id: string;
  mastery: number;
  status: ConceptStatus;
  attempts: number;
  last_practiced_at: string | null;
};

export type LearningGraph = {
  concepts: ConceptNode[];
  edges: ConceptEdge[];
  mastery: Record<string, MasteryRow>;
};

/** Load the full concept graph + this user's mastery map. */
export const getLearningGraph = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as {
      supabase: import("@supabase/supabase-js").SupabaseClient;
      userId: string;
    };

    const [concepts, edges, mastery] = await Promise.all([
      supabase
        .from("concepts")
        .select("id, slug, title, subject, chapter, description, difficulty, importance, exam_weight, est_minutes")
        .order("subject")
        .order("chapter", { nullsFirst: true })
        .order("title"),
      supabase.from("concept_edges").select("from_concept, to_concept, relation"),
      supabase
        .from("user_concept_mastery")
        .select("concept_id, mastery, status, attempts, last_practiced_at")
        .eq("user_id", userId),
    ]);

    if (concepts.error) throw new Error(concepts.error.message);
    if (edges.error) throw new Error(edges.error.message);
    if (mastery.error) throw new Error(mastery.error.message);

    const map: Record<string, MasteryRow> = {};
    for (const m of (mastery.data ?? []) as MasteryRow[]) map[m.concept_id] = m;

    return {
      concepts: (concepts.data ?? []) as ConceptNode[],
      edges: (edges.data ?? []) as ConceptEdge[],
      mastery: map,
    } satisfies LearningGraph;
  });

/** Recompute derived mastery from quiz + flashcard signals. */
export const recomputeMastery = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context as {
      supabase: import("@supabase/supabase-js").SupabaseClient;
    };
    const { data, error } = await supabase.rpc("recompute_user_mastery");
    if (error) throw new Error(error.message);
    return { updated: (data as number | null) ?? 0 };
  });

/** Prereq check for a concept — returns weak prereqs (mastery < threshold). */
export const checkPrerequisites = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ slug: z.string().min(1).max(120) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context as {
      supabase: import("@supabase/supabase-js").SupabaseClient;
    };
    const { data: rows, error } = await supabase.rpc("check_concept_prerequisites", {
      _concept_slug: data.slug,
    });
    if (error) throw new Error(error.message);
    type Row = { prereq_id: string; prereq_slug: string; prereq_title: string; mastery: number; status: ConceptStatus };
    return {
      prerequisites: (rows ?? []) as Row[],
      weak: (rows ?? []).filter((r: Row) => Number(r.mastery) < 0.6),
    };
  });
