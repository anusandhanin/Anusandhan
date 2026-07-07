// Slice 7 — Quiz Studio × PYQ Intelligence panel.
// Renders mode selector, live blueprint preview, and a Generate & Start
// action that persists the quiz into ai_generated_quizzes and hands off
// to the existing runner.

import { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Sparkles, TrendingUp, Flame, Target, RotateCcw, Copy, Shuffle, CalendarClock, BookOpenText, ListChecks, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useSelectedExam } from "@/lib/exam-context";
import { buildPyqQuiz, logPyqQuizGeneration } from "@/lib/pyq-quiz.functions";
import { pyqPicksToQuizQuestions, buildPyqQuizPayload } from "@/lib/pyq-quiz-client";
import type { QuizMode } from "@/lib/pyq-quiz.server";

type ModeDef = { id: QuizMode; label: string; hint: string; icon: React.ComponentType<{ className?: string }> };

const MODES: ModeDef[] = [
  { id: "high_yield",      label: "High-Yield Concepts",     hint: "Top predicted-importance PYQs",   icon: Sparkles },
  { id: "frequent",        label: "Frequently Asked",        hint: "Most repeated concepts",          icon: BookOpenText },
  { id: "trending",        label: "Recently Trending",       hint: "Rising in the last few years",    icon: TrendingUp },
  { id: "weak",            label: "Weak Topics",             hint: "From your mastery data",          icon: Target },
  { id: "revision",        label: "Revision Practice",       hint: "Recent mistakes",                 icon: RotateCcw },
  { id: "variants",        label: "Similar PYQ Variants",    hint: "Cluster mates of a seed",         icon: Copy },
  { id: "adaptive_mixed",  label: "Mixed Adaptive",          hint: "Easy → hard, weak-first",         icon: Shuffle },
  { id: "last_5_years",    label: "Last 5 Years",            hint: "Recent exam window",              icon: CalendarClock },
  { id: "chapter_focus",   label: "Chapter Focus",           hint: "Pool locked to one chapter",      icon: ListChecks },
  { id: "topic_focus",     label: "Topic Focus",             hint: "Pool locked to one topic",        icon: Flame },
];

const NEEDS_ID: Partial<Record<QuizMode, "chapter" | "topic" | "seed">> = {
  chapter_focus: "chapter",
  topic_focus: "topic",
  variants: "seed",
};

export function PyqQuizPanel() {
  const { user } = useAuth();
  const { exam, hasSelection } = useSelectedExam();
  const navigate = useNavigate();
  const [mode, setMode] = useState<QuizMode>("high_yield");
  const [count, setCount] = useState(15);
  const [refId, setRefId] = useState("");
  const [expanded, setExpanded] = useState(true);
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof buildPyqQuiz>> | null>(null);

  const needsId = NEEDS_ID[mode];
  const canRun = !!user && !!exam?.id && (!needsId || refId.trim().length > 0);

  const build = useMutation({
    mutationFn: async () => {
      if (!user || !exam?.id) throw new Error("Select an exam first");
      const args: {
        exam_id: string; mode: QuizMode; count: number; exclude_recent_days: number;
        chapter_id?: string; topic_id?: string; seed_question_id?: string;
      } = {
        exam_id: exam.id,
        mode,
        count,
        exclude_recent_days: 14,
      };
      if (needsId === "chapter") args.chapter_id = refId.trim();
      if (needsId === "topic") args.topic_id = refId.trim();
      if (needsId === "seed") args.seed_question_id = refId.trim();
      return buildPyqQuiz({ data: args });
    },
  });

  const runPreview = async () => {
    try {
      const res = await build.mutateAsync();
      if (res.questions.length === 0) {
        toast.error("No PYQ questions matched this configuration");
        setPreview(null);
        return;
      }
      setPreview(res);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const generate = useMutation({
    mutationFn: async () => {
      if (!user || !exam?.id) throw new Error("Select an exam first");
      const res = preview ?? await build.mutateAsync();
      const questions = pyqPicksToQuizQuestions(res.questions);
      if (questions.length === 0) throw new Error("Selected PYQs weren't gradable — try another mode");
      const title = `${modeLabel(mode)} — ${exam.short_name ?? exam.name ?? "PYQ"}`;
      const payload = buildPyqQuizPayload({
        title,
        questions,
        settings: { count: questions.length },
      });
      const inserted = await supabase.from("ai_generated_quizzes").insert({
        user_id: user.id,
        title,
        source_type: "exam",
        source_content: `PYQ · ${modeLabel(mode)} · ${exam.short_name ?? exam.name ?? ""}`,
        settings: payload.settings as never,
        questions: payload.questions as never,
        status: "ready",
      }).select("id").single();
      if (inserted.error || !inserted.data) throw inserted.error ?? new Error("Failed to save quiz");
      const quizId = inserted.data.id as string;
      // Fire-and-forget analytics.
      const coverage =
        (res.blueprint.concepts_covered.length ? 1 : 0) *
        Math.min(1, questions.length / Math.max(1, res.blueprint.target_count));
      void logPyqQuizGeneration({
        data: {
          exam_id: exam.id,
          mode,
          quiz_id: quizId,
          count: questions.length,
          pyqs_analyzed: res.blueprint.pyqs_analyzed,
          concepts_covered: res.blueprint.concepts_covered.length,
          coverage_score: Number(coverage.toFixed(3)),
          adaptive: mode === "adaptive_mixed",
        },
      }).catch(() => undefined);
      return quizId;
    },
    onSuccess: (quizId) => {
      toast.success("PYQ quiz ready — starting attempt…");
      navigate({ to: "/ai/quiz-studio", search: { quiz: quizId, attempt: 1 } as never });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const busy = build.isPending || generate.isPending;

  const summary = useMemo(() => {
    if (!preview) return null;
    const bp = preview.blueprint;
    return {
      questions: preview.questions.length,
      pyqs: bp.pyqs_analyzed,
      concepts: bp.concepts_covered.length,
      chapters: bp.chapters_covered.length,
      topics: bp.topics_covered.length,
      years: bp.years_analyzed,
      diff: bp.difficulty_distribution,
      reasons: bp.selection_reasons,
    };
  }, [preview]);

  if (!hasSelection) return null;

  return (
    <section className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/5 to-orange-500/5 p-5 sm:p-6">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-3 text-left"
        aria-expanded={expanded}
      >
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-400 mb-1">
            PYQ Intelligence
          </div>
          <h3 className="font-heading text-xl font-semibold">Practice like the real exam</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Adaptive quizzes from past-year questions of {exam?.short_name ?? exam?.name}. Cluster-deduped, difficulty-balanced.
          </p>
        </div>
        {expanded ? <ChevronUp className="size-5 text-muted-foreground" /> : <ChevronDown className="size-5 text-muted-foreground" />}
      </button>

      {expanded ? (
        <div className="mt-5 space-y-4">
          {/* Mode picker */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {MODES.map((m) => {
              const Icon = m.icon;
              const active = m.id === mode;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => { setMode(m.id); setPreview(null); setRefId(""); }}
                  className={`rounded-xl border p-3 text-left transition ${
                    active
                      ? "border-amber-500 bg-amber-500/10 text-foreground shadow-sm"
                      : "border-border bg-card hover:border-amber-400/50"
                  }`}
                >
                  <Icon className={`size-4 ${active ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"}`} />
                  <div className="mt-1.5 text-sm font-semibold leading-tight">{m.label}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{m.hint}</div>
                </button>
              );
            })}
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col text-xs font-semibold text-muted-foreground">
              Questions
              <input
                type="number"
                min={5}
                max={50}
                value={count}
                onChange={(e) => { setCount(Math.max(5, Math.min(50, Number(e.target.value) || 15))); setPreview(null); }}
                className="mt-1 w-24 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </label>
            {needsId ? (
              <label className="flex flex-1 min-w-[220px] flex-col text-xs font-semibold text-muted-foreground">
                {needsId === "seed" ? "Seed question ID (UUID)" : `${needsId === "chapter" ? "Chapter" : "Topic"} ID (UUID)`}
                <input
                  type="text"
                  value={refId}
                  onChange={(e) => { setRefId(e.target.value); setPreview(null); }}
                  placeholder="Paste UUID from your syllabus…"
                  className="mt-1 rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono text-foreground placeholder:text-muted-foreground"
                />
              </label>
            ) : null}
          </div>

          {/* Blueprint preview */}
          {summary ? (
            <div className="rounded-xl border border-border bg-card p-4 text-sm">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Blueprint preview
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat k="Questions" v={String(summary.questions)} />
                <Stat k="PYQs analyzed" v={String(summary.pyqs)} />
                <Stat k="Concepts" v={String(summary.concepts)} />
                <Stat k="Years" v={summary.years.length ? `${summary.years[summary.years.length - 1]}–${summary.years[0]}` : "—"} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                <Chip>Easy · {summary.diff.easy}</Chip>
                <Chip>Medium · {summary.diff.medium}</Chip>
                <Chip>Hard · {summary.diff.hard}</Chip>
                {summary.diff.expert > 0 ? <Chip>Expert · {summary.diff.expert}</Chip> : null}
                <Chip>Chapters · {summary.chapters}</Chip>
                <Chip>Topics · {summary.topics}</Chip>
              </div>
              <details className="mt-3">
                <summary className="cursor-pointer text-xs font-semibold text-muted-foreground hover:text-foreground">
                  Why these questions?
                </summary>
                <ul className="mt-2 space-y-1 pl-4 text-xs text-muted-foreground list-disc">
                  {summary.reasons.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </details>
            </div>
          ) : null}

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={runPreview}
              disabled={!canRun || busy}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-surface disabled:opacity-50"
            >
              {build.isPending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              Preview blueprint
            </button>
            <button
              type="button"
              onClick={() => generate.mutate()}
              disabled={!canRun || busy}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-amber-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-amber-700 disabled:opacity-50"
            >
              {generate.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Generate & start attempt
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{k}</div>
      <div className="mt-0.5 font-semibold">{v}</div>
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-400">
      {children}
    </span>
  );
}

function modeLabel(m: QuizMode): string {
  return MODES.find((x) => x.id === m)?.label ?? m;
}
