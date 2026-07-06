// getExamProfile — server function that assembles the Rich Exam Profile for
// the current user. Combines:
//   • Exam catalog data (pattern, marking, official info)
//   • User preferences (target date/year, daily hours, phase, language, …)
//   • Current subject / chapter / topic pointers (names, not just ids)
//   • Live progress signals (streak, weak/strong topics, quiz accuracy,
//     recent activity, latest AI artefacts)
//
// The result is what powers `buildRichExamPromptContext` on the client and
// is prepended to every AI system prompt via `<ExamContextBridge>`.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const UpdatePrefsInput = z.object({
  target_year: z.number().int().min(2024).max(2100).nullable().optional(),
  target_date: z.string().nullable().optional(), // YYYY-MM-DD
  daily_hours: z.number().min(0).max(24).nullable().optional(),
  preferred_language: z.string().max(40).nullable().optional(),
  current_phase: z.string().max(40).nullable().optional(),
  preparation_level: z.string().max(40).nullable().optional(),
  learning_style: z.string().max(40).nullable().optional(),
  strategy_key: z.string().max(60).nullable().optional(),
  current_subject_id: z.string().uuid().nullable().optional(),
  current_chapter_id: z.string().uuid().nullable().optional(),
  current_topic_id: z.string().uuid().nullable().optional(),
});

type Json = string | number | boolean | null | Json[] | { [k: string]: Json };
export type ExamProfile = {
  hasSelection: boolean;
  exam: {
    id: string; slug: string; name: string; short_name: string | null;
    authority: string | null; official_url: string | null;
    overview: Json; pattern: Json; strategy: Json;
  } | null;
  prefs: {
    target_year: number | null;
    target_date: string | null;       // ISO date
    days_remaining: number | null;
    daily_hours: number | null;
    preferred_language: string | null;
    current_phase: string | null;
    preparation_level: string | null;
    learning_style: string | null;
    strategy_key: string | null;
  };
  current: {
    subject: string | null;
    chapter: string | null;
    topic: string | null;
  };
  progress: {
    current_streak: number;
    longest_streak: number;
    quiz_attempts_30d: number;
    quiz_accuracy_30d: number | null;   // 0..1
    study_minutes_7d: number;
    mastered_concepts: number;
    weak_topics: Array<{ title: string; subject: string | null; mastery: number }>;
    strong_topics: Array<{ title: string; subject: string | null; mastery: number }>;
  };
  recent: {
    last_note_title: string | null;
    last_quiz_title: string | null;
    last_flashcard_deck: string | null;
    last_studied_chapter: string | null;
    unresolved_mistakes: number;
  };
};

function daysBetween(iso: string): number {
  const target = new Date(iso + "T00:00:00Z").getTime();
  const now = Date.now();
  return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
}

export const getExamProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ExamProfile> => {
    const sb = context.supabase;
    const uid = context.userId;

    const empty: ExamProfile = {
      hasSelection: false, exam: null,
      prefs: { target_year: null, target_date: null, days_remaining: null, daily_hours: null,
        preferred_language: null, current_phase: null, preparation_level: null,
        learning_style: null, strategy_key: null },
      current: { subject: null, chapter: null, topic: null },
      progress: { current_streak: 0, longest_streak: 0, quiz_attempts_30d: 0,
        quiz_accuracy_30d: null, study_minutes_7d: 0, mastered_concepts: 0,
        weak_topics: [], strong_topics: [] },
      recent: { last_note_title: null, last_quiz_title: null, last_flashcard_deck: null,
        last_studied_chapter: null, unresolved_mistakes: 0 },
    };

    const { data: sel } = await sb
      .from("user_exam_selection")
      .select("exam_id, target_year, target_date, daily_hours, preferred_language, current_phase, preparation_level, learning_style, strategy_key, current_subject_id, current_chapter_id, current_topic_id")
      .eq("user_id", uid)
      .maybeSingle();

    if (!sel?.exam_id) return empty;

    const [examRes, subjRes, chapRes, topicRes, streakRes, quizRes, mistakesRes, weakRes, strongRes, masteredRes, sessionsRes, noteRes, quizzenRes, deckRes] = await Promise.all([
      sb.from("exams").select("id, slug, name, short_name, authority, official_url, overview, pattern, strategy").eq("id", sel.exam_id).maybeSingle(),
      sel.current_subject_id ? sb.from("exam_subjects").select("name").eq("id", sel.current_subject_id).maybeSingle() : Promise.resolve({ data: null }),
      sel.current_chapter_id ? sb.from("exam_chapters").select("name").eq("id", sel.current_chapter_id).maybeSingle() : Promise.resolve({ data: null }),
      sel.current_topic_id   ? sb.from("exam_topics").select("name").eq("id", sel.current_topic_id).maybeSingle()   : Promise.resolve({ data: null }),
      sb.from("user_streaks").select("current_streak, longest_streak").eq("user_id", uid).maybeSingle(),
      sb.from("quiz_attempts").select("correct_count, total_count, created_at").eq("user_id", uid).gte("created_at", new Date(Date.now() - 30 * 86400_000).toISOString()),
      sb.from("mistakes").select("id", { count: "exact", head: true }).eq("user_id", uid).is("resolved_at", null),
      sb.from("user_concept_mastery")
        .select("mastery, concepts(title, subject)")
        .eq("user_id", uid).lt("mastery", 0.55).order("mastery", { ascending: true }).limit(5),
      sb.from("user_concept_mastery")
        .select("mastery, concepts(title, subject)")
        .eq("user_id", uid).gte("mastery", 0.85).order("mastery", { ascending: false }).limit(5),
      sb.from("user_concept_mastery").select("concept_id", { count: "exact", head: true }).eq("user_id", uid).eq("status", "mastered"),
      sb.from("learning_events").select("duration_seconds, topic, occurred_at").eq("user_id", uid).gte("occurred_at", new Date(Date.now() - 7 * 86400_000).toISOString()).order("occurred_at", { ascending: false }).limit(100),
      sb.from("ai_notes").select("title").eq("user_id", uid).order("updated_at", { ascending: false }).limit(1).maybeSingle(),
      sb.from("ai_generated_quizzes").select("title").eq("user_id", uid).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      sb.from("ai_flashcard_decks").select("title").eq("user_id", uid).order("updated_at", { ascending: false }).limit(1).maybeSingle(),
    ]);

    const exam = examRes.data;
    if (!exam) return empty;

    const quizAttempts = quizRes.data ?? [];
    const totalQ = quizAttempts.reduce((n, r) => n + (r.total_count ?? 0), 0);
    const correctQ = quizAttempts.reduce((n, r) => n + (r.correct_count ?? 0), 0);
    const accuracy = totalQ > 0 ? correctQ / totalQ : null;

    const events = sessionsRes.data ?? [];
    const studyMin = Math.round(events.reduce((n, e) => n + (e.duration_seconds ?? 0), 0) / 60);
    const lastStudied = events.find((e) => e.topic)?.topic ?? null;

    const mapMast = (rows: Array<{ mastery: number | null; concepts: { title: string; subject: string | null } | { title: string; subject: string | null }[] | null }>) =>
      rows.map((r) => {
        const c = Array.isArray(r.concepts) ? r.concepts[0] : r.concepts;
        return { title: c?.title ?? "—", subject: c?.subject ?? null, mastery: Number(r.mastery ?? 0) };
      }).filter((r) => r.title !== "—");

    return {
      hasSelection: true,
      exam: {
        id: exam.id, slug: exam.slug, name: exam.name, short_name: exam.short_name,
        authority: exam.authority, official_url: exam.official_url,
        overview: (exam.overview ?? {}) as Record<string, unknown>,
        pattern: (exam.pattern ?? {}) as Record<string, unknown>,
        strategy: (exam.strategy ?? {}) as Record<string, unknown>,
      },
      prefs: {
        target_year: sel.target_year ?? null,
        target_date: sel.target_date ?? null,
        days_remaining: sel.target_date ? daysBetween(sel.target_date) : null,
        daily_hours: sel.daily_hours != null ? Number(sel.daily_hours) : null,
        preferred_language: sel.preferred_language ?? null,
        current_phase: sel.current_phase ?? null,
        preparation_level: sel.preparation_level ?? null,
        learning_style: sel.learning_style ?? null,
        strategy_key: sel.strategy_key ?? null,
      },
      current: {
        subject: (subjRes.data as { name?: string } | null)?.name ?? null,
        chapter: (chapRes.data as { name?: string } | null)?.name ?? null,
        topic:   (topicRes.data as { name?: string } | null)?.name ?? null,
      },
      progress: {
        current_streak: streakRes.data?.current_streak ?? 0,
        longest_streak: streakRes.data?.longest_streak ?? 0,
        quiz_attempts_30d: quizAttempts.length,
        quiz_accuracy_30d: accuracy,
        study_minutes_7d: studyMin,
        mastered_concepts: masteredRes.count ?? 0,
        weak_topics: mapMast((weakRes.data ?? []) as never),
        strong_topics: mapMast((strongRes.data ?? []) as never),
      },
      recent: {
        last_note_title: noteRes.data?.title ?? null,
        last_quiz_title: quizzenRes.data?.title ?? null,
        last_flashcard_deck: deckRes.data?.title ?? null,
        last_studied_chapter: lastStudied,
        unresolved_mistakes: mistakesRes.count ?? 0,
      },
    };
  });

export const updateExamPrefs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => UpdatePrefsInput.parse(input))
  .handler(async ({ data, context }) => {
    // Only touch keys the caller sent — allows partial updates.
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    for (const [k, v] of Object.entries(data)) if (v !== undefined) patch[k] = v;

    const { error } = await context.supabase
      .from("user_exam_selection")
      .update(patch)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
