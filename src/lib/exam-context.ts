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

export function useExamCategories(opts?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["exam-categories"],
    staleTime: 60 * 60 * 1000,
    enabled: opts?.enabled ?? true,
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

export function useExams(opts?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["exams"],
    staleTime: 60 * 60 * 1000,
    enabled: opts?.enabled ?? true,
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

/* ────────────────────────────── rich profile ────────────────────────────── */

export function useExamProfile(opts?: { enabled?: boolean }) {
  const { user } = useAuth();
  const fn = useServerFn(getExamProfile);
  return useQuery({
    queryKey: ["exam-profile", user?.id],
    enabled: !!user && (opts?.enabled ?? true),
    staleTime: 60_000,
    queryFn: () => fn(),
  });
}

export type ExamPrefsPatch = {
  target_year?: number | null;
  target_date?: string | null;
  daily_hours?: number | null;
  preferred_language?: string | null;
  current_phase?: string | null;
  preparation_level?: string | null;
  learning_style?: string | null;
  strategy_key?: string | null;
  current_subject_id?: string | null;
  current_chapter_id?: string | null;
  current_topic_id?: string | null;
};

export function useUpdateExamPrefs() {
  const qc = useQueryClient();
  const fn = useServerFn(updateExamPrefs);
  return useMutation({
    mutationFn: (data: ExamPrefsPatch) => fn({ data } as never),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["exam-profile"] }),
  });
}

/* ────────────────────────────── prompt context ────────────────────────────── */

// Turn an ExamRow into a compact string every AI generator can prepend to
// its system context. Kept for callers that don't yet have a profile.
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

/* ─────────────────────── rich exam profile → prompt ─────────────────────── */

// Structured Exam Profile → the multi-line context block that every AI
// generator receives. Deterministic, no side effects. Sections that are
// empty are simply skipped so the prompt stays lean.
export function buildRichExamPromptContext(p: ExamProfile | null | undefined): string | null {
  if (!p || !p.hasSelection || !p.exam) return null;
  const exam = p.exam;
  const lines: string[] = [];
  const push = (label: string, value: string | null | undefined) => {
    if (value != null && String(value).length) lines.push(`- ${label}: ${value}`);
  };

  lines.push(`# Exam Profile — respect as authoritative`);
  push("Exam", `${exam.name}${exam.short_name && exam.short_name !== exam.name ? ` (${exam.short_name})` : ""}`);
  push("Conducting body", exam.authority);
  const ov = exam.overview as { summary?: string; mode?: string; languages?: string[] };
  push("Mode", ov.mode);
  if (ov.languages?.length) push("Official languages", ov.languages.join(", "));
  if (ov.summary) push("About", ov.summary);

  const pat = exam.pattern as { papers?: Array<{ name?: string; questions?: unknown; marks?: unknown; duration_minutes?: unknown }>; marking?: { correct?: unknown; incorrect?: unknown } };
  const paper = pat.papers?.[0];
  if (paper) {
    const bits = [paper.name, paper.questions != null ? `${paper.questions} Qs` : null,
      paper.marks != null ? `${paper.marks} marks` : null,
      paper.duration_minutes != null ? `${paper.duration_minutes} min` : null].filter(Boolean);
    if (bits.length) push("Pattern", bits.join(" · "));
  }
  if (pat.marking?.correct != null) {
    push("Marking", `+${pat.marking.correct}${pat.marking.incorrect != null ? ` / ${pat.marking.incorrect} wrong` : ""}`);
  }

  // Preferences
  push("Target year", p.prefs.target_year ? String(p.prefs.target_year) : null);
  push("Target exam date", p.prefs.target_date);
  push("Days remaining", p.prefs.days_remaining != null ? String(p.prefs.days_remaining) : null);
  push("Daily study hours", p.prefs.daily_hours != null ? `${p.prefs.daily_hours}h` : null);
  push("Preferred language", p.prefs.preferred_language);
  push("Current phase", p.prefs.current_phase);
  push("Preparation level", p.prefs.preparation_level);
  push("Learning style", p.prefs.learning_style);
  push("Chosen strategy", p.prefs.strategy_key);

  // Where they are right now
  push("Current subject", p.current.subject);
  push("Current chapter", p.current.chapter);
  push("Current topic", p.current.topic);

  // Progress signals
  push("Current streak", p.progress.current_streak ? `${p.progress.current_streak} days (longest ${p.progress.longest_streak})` : null);
  push("Quiz accuracy (30d)", p.progress.quiz_accuracy_30d != null
    ? `${Math.round(p.progress.quiz_accuracy_30d * 100)}% over ${p.progress.quiz_attempts_30d} attempts` : null);
  push("Study minutes (7d)", p.progress.study_minutes_7d ? String(p.progress.study_minutes_7d) : null);
  push("Concepts mastered", p.progress.mastered_concepts ? String(p.progress.mastered_concepts) : null);
  if (p.progress.weak_topics.length) {
    push("Weak topics", p.progress.weak_topics.map((t) => `${t.title}${t.subject ? ` (${t.subject})` : ""} — ${Math.round(t.mastery * 100)}%`).join("; "));
  }
  if (p.progress.strong_topics.length) {
    push("Strong topics", p.progress.strong_topics.map((t) => t.title).join("; "));
  }

  // Recent activity
  push("Last studied chapter", p.recent.last_studied_chapter);
  push("Last note", p.recent.last_note_title);
  push("Last quiz", p.recent.last_quiz_title);
  push("Last flashcard deck", p.recent.last_flashcard_deck);
  push("Unresolved mistakes", p.recent.unresolved_mistakes ? String(p.recent.unresolved_mistakes) : null);

  lines.push("");
  lines.push("Guidance: Calibrate difficulty, terminology, examples, and language to this exam and to the learner's current level. Weight topics by real exam importance. When choosing what to reinforce, prefer the learner's weak topics and unresolved mistakes. Never ask the learner which exam, syllabus, or pattern to use — it is stated above.");

  return lines.join("\n");
}

