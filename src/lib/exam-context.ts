// Shared Exam context — the "brain" that lets every AI feature adapt to the
// student's currently selected exam without each caller re-fetching or
// re-explaining which exam we're preparing for.
//
// Reads happen client-side against Supabase (catalog is public via RLS,
// user selection is scoped to auth.uid()). Writes go through
// `setSelectedExam` in `exam.functions.ts` for auditability.

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { setSelectedExam, clearSelectedExam } from "@/lib/exam.functions";
import { getExamProfile, updateExamPrefs, type ExamProfile } from "@/lib/exam-profile.functions";
export type { ExamProfile } from "@/lib/exam-profile.functions";

export type ExamCategory = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  sort_order: number;
};

export type ExamRow = {
  id: string;
  slug: string;
  name: string;
  short_name: string | null;
  authority: string | null;
  official_url: string | null;
  category_id: string;
  overview: Record<string, unknown>;
  eligibility: Record<string, unknown>;
  pattern: Record<string, unknown>;
  strategy: Record<string, unknown>;
  tags: string[];
  featured: boolean;
  sort_order: number;
};

export type SyllabusChapter = { id: string; name: string; weightage: number | null; importance: number | null; sort_order: number };
export type SyllabusSubject = { id: string; name: string; weightage: number | null; sort_order: number; chapters: SyllabusChapter[] };

/* ────────────────────────────── catalog ────────────────────────────── */

export function useExamCategories() {
  return useQuery({
    queryKey: ["exam-categories"],
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exam_categories")
        .select("id, slug, name, description, icon, sort_order")
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as ExamCategory[];
    },
  });
}

export function useExams() {
  return useQuery({
    queryKey: ["exams"],
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select("id, slug, name, short_name, authority, official_url, category_id, overview, eligibility, pattern, strategy, tags, featured, sort_order")
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as ExamRow[];
    },
  });
}

export function useExamBySlug(slug: string | undefined) {
  return useQuery({
    queryKey: ["exam", slug],
    enabled: !!slug,
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select("id, slug, name, short_name, authority, official_url, category_id, overview, eligibility, pattern, strategy, tags, featured, sort_order")
        .eq("slug", slug!)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as unknown as ExamRow | null;
    },
  });
}

export function useExamSyllabus(examId: string | undefined) {
  return useQuery({
    queryKey: ["exam-syllabus", examId],
    enabled: !!examId,
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const { data: subjects, error: se } = await supabase
        .from("exam_subjects")
        .select("id, name, weightage, sort_order")
        .eq("exam_id", examId!)
        .order("sort_order", { ascending: true });
      if (se) throw se;
      const subjectIds = (subjects ?? []).map((s) => s.id);
      if (!subjectIds.length) return [] as SyllabusSubject[];
      const { data: chapters, error: ce } = await supabase
        .from("exam_chapters")
        .select("id, subject_id, name, weightage, importance, sort_order")
        .in("subject_id", subjectIds)
        .order("sort_order", { ascending: true });
      if (ce) throw ce;
      return (subjects ?? []).map((s) => ({
        id: s.id, name: s.name, weightage: s.weightage, sort_order: s.sort_order,
        chapters: (chapters ?? [])
          .filter((c) => c.subject_id === s.id)
          .map((c) => ({ id: c.id, name: c.name, weightage: c.weightage, importance: c.importance, sort_order: c.sort_order })),
      })) as SyllabusSubject[];
    },
  });
}

/* ────────────────────────────── selection ────────────────────────────── */

export function useSelectedExam() {
  const { user } = useAuth();

  const selection = useQuery({
    queryKey: ["user-exam-selection", user?.id],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_exam_selection")
        .select("exam_id, selected_at")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data ?? null;
    },
  });

  const exam = useQuery({
    queryKey: ["exam-by-id", selection.data?.exam_id],
    enabled: !!selection.data?.exam_id,
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select("id, slug, name, short_name, authority, official_url, category_id, overview, eligibility, pattern, strategy, tags, featured, sort_order")
        .eq("id", selection.data!.exam_id)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as unknown as ExamRow | null;
    },
  });

  return {
    exam: exam.data ?? null,
    loading: selection.isLoading || exam.isLoading,
    hasSelection: !!selection.data?.exam_id,
  };
}

export function useSetSelectedExam() {
  const qc = useQueryClient();
  const setFn = useServerFn(setSelectedExam);
  const clearFn = useServerFn(clearSelectedExam);
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["user-exam-selection"] });
    qc.invalidateQueries({ queryKey: ["exam-by-id"] });
  };
  const set = useMutation({
    mutationFn: (examId: string) => setFn({ data: { examId } }),
    onSuccess: invalidate,
  });
  const clear = useMutation({ mutationFn: () => clearFn(), onSuccess: invalidate });
  return { set, clear };
}

/* ────────────────────────────── prompt context ────────────────────────────── */

// Turn an ExamRow into the compact string every AI generator can prepend to
// its system context. Deterministic — no calls, no side effects.
export function buildExamPromptContext(exam: ExamRow | null | undefined): string | null {
  if (!exam) return null;
  const p = exam.pattern as { papers?: Array<{ name?: string; questions?: unknown; marks?: unknown; duration_minutes?: unknown }>; marking?: { correct?: unknown; incorrect?: unknown }; medium?: string };
  const o = exam.overview as { summary?: string; mode?: string; languages?: string[] };
  const parts: string[] = [];
  parts.push(`Learner is preparing for: ${exam.name}${exam.short_name && exam.short_name !== exam.name ? ` (${exam.short_name})` : ""}.`);
  if (exam.authority) parts.push(`Conducting authority: ${exam.authority}.`);
  if (o.summary) parts.push(o.summary);
  if (o.mode) parts.push(`Mode: ${o.mode}.`);
  if (Array.isArray(p.papers) && p.papers.length) {
    const paper = p.papers[0];
    const bits: string[] = [];
    if (paper.name) bits.push(paper.name);
    if (paper.questions != null) bits.push(`${paper.questions} questions`);
    if (paper.marks != null) bits.push(`${paper.marks} marks`);
    if (paper.duration_minutes != null) bits.push(`${paper.duration_minutes} min`);
    if (bits.length) parts.push(`Pattern: ${bits.join(", ")}.`);
  }
  if (p.marking && p.marking.correct != null) {
    parts.push(`Marking: +${p.marking.correct}${p.marking.incorrect != null ? ` / ${p.marking.incorrect} on wrong` : ""}.`);
  }
  parts.push(
    "Calibrate difficulty, terminology, examples, and language to this exam. " +
    "Weight topics by their real exam importance. When helpful, refer to previous-year patterns and official phrasing.",
  );
  return parts.join(" ");
}
