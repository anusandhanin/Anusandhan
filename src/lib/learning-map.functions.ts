// Phase 11 / 11.1 — AI Learning Map server functions.
// Concept graph reads + mastery recompute + prerequisite checks + explanations.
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

export type ExamWeightRow = {
  concept_id: string;
  exam_slug: string;
  weight: number;
  frequency: number;
};

export type LearningGraph = {
  concepts: ConceptNode[];
  edges: ConceptEdge[];
  mastery: Record<string, MasteryRow>;
  examWeights: Record<string, Record<string, ExamWeightRow>>; // conceptId -> exam_slug -> row
};

type Ctx = { supabase: import("@supabase/supabase-js").SupabaseClient; userId: string };

/** Load the full concept graph + this user's mastery map + exam weight overlays. */
export const getLearningGraph = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as Ctx;

    const [concepts, edges, mastery, exams] = await Promise.all([
      supabase
        .from("concepts")
        .select("id, slug, title, subject, chapter, description, difficulty, importance, exam_weight, est_minutes")
        .order("subject").order("chapter", { nullsFirst: true }).order("title"),
      supabase.from("concept_edges").select("from_concept, to_concept, relation"),
      supabase
        .from("user_concept_mastery")
        .select("concept_id, mastery, status, attempts, last_practiced_at")
        .eq("user_id", userId),
      supabase.from("concept_exam_weights").select("concept_id, exam_slug, weight, frequency"),
    ]);

    if (concepts.error) throw new Error(concepts.error.message);
    if (edges.error) throw new Error(edges.error.message);
    if (mastery.error) throw new Error(mastery.error.message);
    if (exams.error) throw new Error(exams.error.message);

    const map: Record<string, MasteryRow> = {};
    for (const m of (mastery.data ?? []) as MasteryRow[]) map[m.concept_id] = m;

    const ew: Record<string, Record<string, ExamWeightRow>> = {};
    for (const r of (exams.data ?? []) as ExamWeightRow[]) {
      (ew[r.concept_id] ||= {})[r.exam_slug] = r;
    }

    return {
      concepts: (concepts.data ?? []) as ConceptNode[],
      edges: (edges.data ?? []) as ConceptEdge[],
      mastery: map,
      examWeights: ew,
    } satisfies LearningGraph;
  });

/** Recompute derived mastery from every learning signal we track. */
export const recomputeMastery = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context as Ctx;
    const { data, error } = await supabase.rpc("recompute_user_mastery");
    if (error) throw new Error(error.message);
    return { updated: (data as number | null) ?? 0 };
  });

/** Weak prereq quick check — kept for Raman's chat injection. */
export const checkPrerequisites = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ slug: z.string().min(1).max(120) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context as Ctx;
    const { data: rows, error } = await supabase.rpc("check_concept_prerequisites", {
      _concept_slug: data.slug,
    });
    if (error) throw new Error(error.message);
    type Row = { prereq_id: string; prereq_slug: string; prereq_title: string; mastery: number; status: ConceptStatus };
    return {
      prerequisites: (rows ?? []) as Row[],
      weak: ((rows ?? []) as Row[]).filter((r) => Number(r.mastery) < 0.6),
    };
  });

// ── Phase 11.1 additions ────────────────────────────────────────────────────

export type Evidence = { kind: string; label: string; value?: number };
export type TimelineItem = { at: string; kind: string; detail: string };
export type WeakPrereq = { id: string; slug: string; title: string; mastery: number; status: ConceptStatus };
export type Prediction = { downstream_count: number; sessions_to_master: number; wrong_quiz_questions: number };
export type ConceptExplanation = {
  concept: { id: string; slug: string; title: string; subject: string };
  mastery: number;
  status: ConceptStatus;
  attempts: number;
  evidence: Evidence[];
  weak_prereqs: WeakPrereq[];
  timeline: TimelineItem[];
  prediction: Prediction;
};

/** Explain a concept: evidence, prediction, timeline, weak prereqs. */
export const getConceptExplanation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ slug: z.string().min(1).max(120) }).parse(input),
  )
  .handler(async ({ data, context }): Promise<ConceptExplanation> => {
    const { supabase } = context as Ctx;
    const { data: row, error } = await supabase.rpc("get_concept_explanation", { _slug: data.slug });
    if (error) throw new Error(error.message);
    return row as unknown as ConceptExplanation;
  });

export type RootBlocker = { concept_id: string; slug: string; title: string; mastery: number; blocks: number };

export const getRootBlockers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<RootBlocker[]> => {
    const { supabase } = context as Ctx;
    const { data, error } = await supabase.rpc("find_root_blockers", { _limit: 5 });
    if (error) throw new Error(error.message);
    return (data ?? []) as RootBlocker[];
  });

export type LearningInsights = {
  overall_mastery: number;
  subjects: { subject: string; mastery: number; total: number; mastered: number }[];
  strongest_subject: string | null;
  weakest_subject: string | null;
  root_blockers: { slug: string; title: string; mastery: number; blocks: number }[];
};

export const getLearningInsights = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<LearningInsights> => {
    const { supabase } = context as Ctx;
    const { data, error } = await supabase.rpc("get_learning_insights");
    if (error) throw new Error(error.message);
    return data as unknown as LearningInsights;
  });
