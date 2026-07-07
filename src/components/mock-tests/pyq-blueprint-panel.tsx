// Slice 6 — PYQ Blueprint panel for the Mock Test Studio Creator.
// Renders a live exam blueprint (chapter / difficulty / trend) and, on
// confirm, generates a full paper of real PYQs and hands the assembled
// MockTest back to the Creator via onGenerated.

import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  Sparkles, Loader2, TrendingUp, Target, Layers, CheckCircle2, AlertCircle,
} from "lucide-react";
import { buildExamBlueprint, buildPyqPaper, logMockGenerationMetrics } from "@/lib/pyq-intel.functions";
import { pyqQuestionsToMock, assemblePyqMockTest } from "@/lib/pyq-mock-client";
import type { MockTest, ExamType, Difficulty, TestMode } from "@/lib/mock-tests";

type PaperMode = "full_exam" | "chapter" | "topic" | "weak_topic" | "revision";

const MODES: { id: PaperMode; label: string; hint: string }[] = [
  { id: "full_exam",  label: "Full Exam Simulation", hint: "Match the real exam blueprint" },
  { id: "chapter",    label: "Chapter Mock",         hint: "Historical chapter weightage" },
  { id: "topic",      label: "Topic Mock",           hint: "PYQ frequency + concept weight" },
  { id: "weak_topic", label: "Weak Topic Mock",      hint: "Your mistakes × PYQ importance" },
  { id: "revision",   label: "Revision Mock",        hint: "Canonical + recent trends" },
];

type Props = {
  exam: ExamType;
  totalQuestions: number;
  durationMinutes: number;
  marksPerQuestion: number;
  negativeMarking: number;
  language: string;
  difficulty: Difficulty;
  testMode: TestMode;
  titleHint?: string;
  onGenerated: (mock: MockTest) => void;
};

export function PyqBlueprintPanel(props: Props) {
  const [mode, setMode] = useState<PaperMode>("full_exam");
  const [excludeDays, setExcludeDays] = useState(14);
  const [lastReport, setLastReport] = useState<null | {
    predicted: number; chapters: number; topics: number; picked: number;
  }>(null);

  // Resolve the user's selected exam_id (uuid) — the studio uses ExamType slugs,
  // so we look up the matching pyq_papers metadata. If none is set, the panel
  // stays disabled and tells the user why.
  const examUuidQuery = useQuery({
    queryKey: ["pyq-blueprint-exam-uuid"],
    queryFn: async () => {
      const { data: sel } = await supabase
        .from("user_exam_selection")
        .select("exam_id")
        .maybeSingle();
      return sel?.exam_id ?? null;
    },
    staleTime: 60_000,
  });

  const examUuid = examUuidQuery.data;

  const blueprintQuery = useQuery({
    queryKey: ["pyq-blueprint", examUuid, mode, props.totalQuestions, props.durationMinutes],
    enabled: !!examUuid,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      return await buildExamBlueprint({ data: {
        exam_id: examUuid!,
        mode,
        total_questions: props.totalQuestions,
        time_minutes: props.durationMinutes,
      } });
    },
  });

  const generate = useMutation({
    mutationFn: async () => {
      if (!examUuid) throw new Error("Select an exam first (Onboarding → Exam).");
      const res = await buildPyqPaper({ data: {
        exam_id: examUuid,
        mode,
        total_questions: props.totalQuestions,
        time_minutes: props.durationMinutes,
        exclude_recent_days: excludeDays,
      } });
      const questions = pyqQuestionsToMock(res.questions, {
        marksPerQuestionFallback: props.marksPerQuestion,
        negativeMarking: props.negativeMarking,
        seconds: res.blueprint.time_allocation.seconds_per_question,
      });
      if (questions.length === 0) {
        throw new Error("No usable PYQ questions found for this blueprint yet.");
      }
      const mock = assemblePyqMockTest({
        title: props.titleHint || `${modeLabel(mode)} — PYQ`,
        exam: props.exam,
        mode: props.testMode,
        difficulty: props.difficulty,
        durationMinutes: props.durationMinutes,
        marksPerQuestion: props.marksPerQuestion,
        negativeMarking: props.negativeMarking,
        language: props.language,
        questions,
      });
      // Fire-and-forget analytics
      void logMockGenerationMetrics({ data: {
        exam_id: examUuid,
        mode,
        total_questions: props.totalQuestions,
        picked_questions: questions.length,
        coverage: res.coverage,
      } });
      setLastReport({
        predicted: res.coverage.predicted_exam_similarity,
        chapters: res.coverage.chapter_coverage,
        topics: res.coverage.topic_coverage,
        picked: questions.length,
      });
      return mock;
    },
    onSuccess: (mock) => {
      toast.success("PYQ-backed mock generated");
      props.onGenerated(mock);
    },
    onError: (e: Error) => toast.error(e.message || "Couldn't generate PYQ paper"),
  });

  const bp = blueprintQuery.data;
  const disabled = !examUuid || blueprintQuery.isLoading || generate.isPending;

  const distribution = useMemo(() => {
    if (!bp) return null;
    const dd = bp.difficulty_distribution;
    const total = dd.easy + dd.medium + dd.hard + dd.expert || 1;
    return {
      easy: Math.round((dd.easy / total) * 100),
      medium: Math.round((dd.medium / total) * 100),
      hard: Math.round((dd.hard + dd.expert) / total * 100),
    };
  }, [bp]);

  return (
    <div className="p-5 rounded-3xl border border-indigo-200 bg-gradient-to-br from-indigo-50 to-white dark:from-indigo-950/40 dark:to-slate-950 dark:border-indigo-900 space-y-4">
      <div className="flex items-center gap-2">
        <Sparkles className="size-4 text-indigo-600 dark:text-indigo-400" />
        <div className="font-semibold">Generate from PYQ Blueprint</div>
        <span className="ml-auto text-[10px] uppercase tracking-widest bg-indigo-600 text-white px-2 py-0.5 rounded-full">real exam pattern</span>
      </div>

      {!examUuid ? (
        <div className="text-xs text-amber-700 dark:text-amber-400 flex items-center gap-2">
          <AlertCircle className="size-3.5" />
          Select an exam in onboarding to unlock PYQ blueprint generation.
        </div>
      ) : null}

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {MODES.map((m) => {
          const active = mode === m.id;
          return (
            <button key={m.id} type="button" onClick={() => setMode(m.id)}
              className={`text-left p-2.5 rounded-xl border text-xs transition ${active ? "border-indigo-500 bg-indigo-100 dark:bg-indigo-950/60" : "border-border hover:border-indigo-300"}`}>
              <div className="font-semibold text-[13px]">{m.label}</div>
              <div className="text-[11px] text-muted-foreground">{m.hint}</div>
            </button>
          );
        })}
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <label className="text-xs">
          <span className="font-semibold text-muted-foreground">Exclude recently practised (days)</span>
          <input type="number" min={0} max={90} value={excludeDays}
            onChange={(e) => setExcludeDays(Math.max(0, +e.target.value))}
            className="input mt-1" />
        </label>
        <div className="text-[11px] text-muted-foreground self-end">
          Seconds per question: <strong>{bp?.time_allocation.seconds_per_question ?? "—"}</strong> · Buffer: <strong>{bp?.time_allocation.buffer_minutes ?? 0} min</strong>
        </div>
      </div>

      {/* Blueprint preview */}
      <div className="rounded-2xl border border-border bg-card/50 p-3 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-widest">
          <Target className="size-3.5" /> Blueprint
        </div>
        {blueprintQuery.isLoading ? (
          <div className="text-xs text-muted-foreground">Building blueprint…</div>
        ) : bp ? (
          <>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <Stat label="Questions" value={String(bp.total_questions)} />
              <Stat label="Chapters" value={String(bp.chapter_distribution.length)} />
              <Stat label="Topics" value={String(bp.topic_distribution.length)} />
            </div>

            {distribution ? (
              <div>
                <div className="text-[11px] font-semibold text-muted-foreground mb-1">Difficulty</div>
                <div className="flex h-3 rounded-full overflow-hidden bg-muted">
                  <div style={{ width: `${distribution.easy}%` }} className="bg-emerald-400" title={`Easy ${distribution.easy}%`} />
                  <div style={{ width: `${distribution.medium}%` }} className="bg-amber-400" title={`Medium ${distribution.medium}%`} />
                  <div style={{ width: `${distribution.hard}%` }} className="bg-rose-500" title={`Hard ${distribution.hard}%`} />
                </div>
                <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                  <span>Easy {distribution.easy}%</span>
                  <span>Medium {distribution.medium}%</span>
                  <span>Hard {distribution.hard}%</span>
                </div>
              </div>
            ) : null}

            {bp.trend_adjustment.boosted_topics.length + bp.trend_adjustment.demoted_topics.length > 0 ? (
              <div className="flex items-start gap-2 text-[11px] text-muted-foreground">
                <TrendingUp className="size-3.5 mt-0.5 text-emerald-600" />
                <div>
                  {bp.trend_adjustment.summary.filter(Boolean).join(" · ")}
                </div>
              </div>
            ) : null}

            <details className="text-[11px] rounded-lg bg-muted/40 px-2.5 py-1.5">
              <summary className="cursor-pointer font-medium">Why this blueprint</summary>
              <ul className="mt-1 space-y-0.5 text-muted-foreground">
                {bp.meta.reasons.map((r, i) => <li key={i}>• {r}</li>)}
                <li>• Last {bp.meta.years_analyzed.length || 0} years, {bp.meta.pyqs_analyzed || 0} PYQs analysed</li>
              </ul>
            </details>
          </>
        ) : (
          <div className="text-xs text-muted-foreground">Blueprint unavailable.</div>
        )}
      </div>

      {/* Coverage report after generation */}
      {lastReport ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-900 p-3 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-widest">
            <CheckCircle2 className="size-3.5" /> Coverage report
          </div>
          <div className="grid grid-cols-4 gap-2 text-xs">
            <Stat label="Predicted similarity" value={`${Math.round(lastReport.predicted * 100)}%`} />
            <Stat label="Chapter coverage" value={`${Math.round(lastReport.chapters * 100)}%`} />
            <Stat label="Topic coverage" value={`${Math.round(lastReport.topics * 100)}%`} />
            <Stat label="Questions selected" value={String(lastReport.picked)} />
          </div>
        </div>
      ) : null}

      <button type="button"
        disabled={disabled}
        onClick={() => generate.mutate()}
        className="w-full bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 rounded-xl font-semibold flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg shadow-indigo-500/20 transition">
        {generate.isPending ? <Loader2 className="size-4 animate-spin" /> : <Layers className="size-4" />}
        {generate.isPending ? "Selecting PYQs…" : "Generate PYQ-backed mock"}
      </button>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-background/60 border border-border p-2">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="text-sm font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function modeLabel(m: PaperMode): string {
  return MODES.find((x) => x.id === m)?.label ?? "PYQ Mock";
}
