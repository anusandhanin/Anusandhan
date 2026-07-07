// Slice 9 — PYQ-driven Study Plan panel for the Study Planner Studio.
// Shows adaptive multi-day plan built from the shared priority engine,
// with per-session slot mix, explainability, forecast, and replan hooks.

import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  Sparkles, Loader2, Target, TrendingUp, CheckCircle2, AlertCircle,
  BookOpen, Layers, FileText, Brain, Repeat, FlaskConical, MessageSquare,
  Calendar, Clock, Zap,
} from "lucide-react";
import {
  buildStudyPlan, replanStudyPlan, logStudyPlanGeneration,
} from "@/lib/pyq-planner.functions";

type PlanMode =
  | "full_exam" | "chapter" | "topic" | "weak_recovery"
  | "last_30" | "last_7" | "weekend_intensive"
  | "daily_adaptive" | "revision_sprint" | "mock_recovery";

const MODES: { id: PlanMode; label: string; hint: string }[] = [
  { id: "full_exam",         label: "Full Exam Plan",       hint: "End-to-end syllabus march" },
  { id: "daily_adaptive",    label: "Daily Adaptive",       hint: "Rebalances every day" },
  { id: "weak_recovery",     label: "Weak Area Recovery",   hint: "Low mastery + mistakes" },
  { id: "last_30",           label: "Last 30 Days",         hint: "Month sprint" },
  { id: "last_7",            label: "Last 7 Days",          hint: "Final week" },
  { id: "weekend_intensive", label: "Weekend Intensive",    hint: "Sat/Sun deep dives" },
  { id: "revision_sprint",   label: "Revision Sprint",      hint: "Spaced review" },
  { id: "mock_recovery",     label: "Mock Recovery",        hint: "Fix recent mock gaps" },
  { id: "chapter",           label: "Chapter Plan",         hint: "One chapter, deep" },
  { id: "topic",             label: "Topic Plan",           hint: "One topic, deep" },
];

const SLOT_META: Record<string, { icon: any; color: string }> = {
  notes:         { icon: FileText,     color: "text-blue-500" },
  flashcards:    { icon: Layers,       color: "text-emerald-500" },
  pyq_practice:  { icon: Target,       color: "text-orange-500" },
  quiz:          { icon: Brain,        color: "text-purple-500" },
  mock:          { icon: FlaskConical, color: "text-rose-500" },
  revision:      { icon: Repeat,       color: "text-amber-500" },
  raman:         { icon: MessageSquare,color: "text-cyan-500" },
};

export function PyqPlanPanel() {
  const [mode, setMode] = useState<PlanMode>("daily_adaptive");
  const [dailyMinutes, setDailyMinutes] = useState(60);
  const [horizon, setHorizon] = useState(14);
  const [examDate, setExamDate] = useState<string>("");
  const [plan, setPlan] = useState<any | null>(null);

  const examUuidQuery = useQuery({
    queryKey: ["pyq-planner-exam-uuid"],
    queryFn: async () => {
      const { data } = await supabase.from("user_exam_selection").select("exam_id,exam_date").maybeSingle();
      if (data?.exam_date && !examDate) setExamDate(String(data.exam_date));
      return data?.exam_id ?? null;
    },
    staleTime: 60_000,
  });
  const examUuid = examUuidQuery.data;

  const genMutation = useMutation({
    mutationFn: async () => {
      if (!examUuid) throw new Error("Select an exam in your profile first");
      return await buildStudyPlan({ data: {
        exam_id: examUuid,
        mode,
        daily_minutes: dailyMinutes,
        horizon_days: horizon,
        exam_date: examDate || null,
      } });
    },
    onSuccess: async (result) => {
      setPlan(result);
      toast.success(`Plan ready: ${result.sessions.length} sessions`);
      try {
        await logStudyPlanGeneration({ data: {
          exam_id: examUuid!,
          mode,
          session_count: result.sessions.length,
          concept_count: new Set(result.sessions.flatMap((s: any) => s.concepts.map((c: any) => c.concept_id))).size,
          total_minutes: result.total_minutes,
          coverage_by_importance: result.forecast.coverage_by_importance,
          readiness_estimate: result.forecast.readiness_estimate,
          is_replan: false,
        } });
      } catch { /* fire-and-forget */ }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const replanMutation = useMutation({
    mutationFn: async (event: any) => {
      if (!plan) throw new Error("Generate a plan first");
      return await replanStudyPlan({ data: { plan, event } });
    },
    onSuccess: (result) => {
      setPlan(result);
      toast.success("Plan rebalanced");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const chapterList = useMemo(() => plan?.forecast?.coverage_by_chapter ?? [], [plan]);

  return (
    <div className="rounded-2xl border bg-card p-5 space-y-4">
      <header className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-brand-soft grid place-items-center">
          <Sparkles className="w-5 h-5 text-brand" />
        </div>
        <div className="flex-1">
          <h3 className="font-semibold">PYQ-driven Study Plan</h3>
          <p className="text-xs text-muted-foreground">
            Adaptive plan built from historical exam weightage, your mastery, and mistake history.
          </p>
        </div>
        {plan && (
          <div className="text-xs px-2 py-1 rounded-full bg-success/10 text-success flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Readiness {Math.round(plan.forecast.readiness_estimate * 100)}%
          </div>
        )}
      </header>

      {!examUuid && !examUuidQuery.isLoading && (
        <div className="text-xs p-3 rounded-lg bg-warning/10 text-warning flex items-start gap-2">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          Select an exam in your profile to enable PYQ-driven planning.
        </div>
      )}

      {/* Mode grid */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        {MODES.map((m) => (
          <button
            key={m.id}
            onClick={() => setMode(m.id)}
            className={`text-left p-3 rounded-lg border text-xs transition ${
              mode === m.id ? "border-brand bg-brand-soft" : "border-border hover:border-brand/40"
            }`}
          >
            <div className="font-medium mb-0.5">{m.label}</div>
            <div className="text-[10px] text-muted-foreground">{m.hint}</div>
          </button>
        ))}
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <label className="space-y-1">
          <span className="text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" /> Daily minutes</span>
          <input type="number" min={15} max={240} value={dailyMinutes}
            onChange={(e) => setDailyMinutes(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg border bg-background" />
        </label>
        <label className="space-y-1">
          <span className="text-muted-foreground flex items-center gap-1"><Calendar className="w-3 h-3" /> Horizon (days)</span>
          <input type="number" min={1} max={90} value={horizon}
            onChange={(e) => setHorizon(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg border bg-background" />
        </label>
        <label className="space-y-1">
          <span className="text-muted-foreground flex items-center gap-1"><Target className="w-3 h-3" /> Exam date</span>
          <input type="date" value={examDate}
            onChange={(e) => setExamDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border bg-background" />
        </label>
      </div>

      <button
        onClick={() => genMutation.mutate()}
        disabled={!examUuid || genMutation.isPending}
        className="w-full py-2.5 rounded-lg bg-brand text-brand-foreground text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2"
      >
        {genMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
        {plan ? "Regenerate plan" : "Generate adaptive plan"}
      </button>

      {plan && (
        <div className="space-y-4">
          {/* Forecast */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
            <Stat icon={TrendingUp} label="Importance covered" value={`${Math.round(plan.forecast.coverage_by_importance * 100)}%`} />
            <Stat icon={Target} label="High-yield left" value={String(plan.forecast.remaining_high_yield)} />
            <Stat icon={Layers} label="Chapters touched" value={String(chapterList.length)} />
            <Stat icon={Clock} label="Total minutes" value={String(plan.total_minutes)} />
          </div>

          <div className="text-xs p-3 rounded-lg bg-muted/50 space-y-1">
            <div className="font-medium">Next best step</div>
            <div className="text-muted-foreground">{plan.forecast.recommended_next_action}</div>
          </div>

          {/* Sessions */}
          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {plan.sessions.map((s: any) => (
              <SessionCard
                key={s.id}
                session={s}
                onSkip={() => replanMutation.mutate({ type: "skipped", session_id: s.id })}
                onComplete={() => replanMutation.mutate({
                  type: "completed",
                  session_id: s.id,
                  covered_concept_ids: s.concepts.map((c: any) => c.concept_id),
                })}
              />
            ))}
          </div>

          {/* Why this plan */}
          <details className="text-xs">
            <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Why this plan?</summary>
            <ul className="mt-2 space-y-1 pl-4 list-disc text-muted-foreground">
              {plan.explanation.mode_reasons.map((r: string, i: number) => <li key={i}>{r}</li>)}
            </ul>
          </details>
        </div>
      )}
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="p-3 rounded-lg bg-muted/40">
      <div className="flex items-center gap-1 text-muted-foreground mb-1"><Icon className="w-3 h-3" /> {label}</div>
      <div className="font-semibold text-sm">{value}</div>
    </div>
  );
}

function SessionCard({ session, onSkip, onComplete }: { session: any; onSkip: () => void; onComplete: () => void }) {
  return (
    <div className="p-3 rounded-lg border bg-background space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs">
          <div className="font-medium">Day {session.day_index + 1} · {session.date}</div>
          <div className="text-muted-foreground">{session.minutes} min · {session.concepts.length} concept{session.concepts.length === 1 ? "" : "s"} · priority {session.priority_score}</div>
        </div>
        <div className="flex gap-1">
          <button onClick={onSkip} className="text-[10px] px-2 py-1 rounded border hover:bg-muted">Skip</button>
          <button onClick={onComplete} className="text-[10px] px-2 py-1 rounded bg-success/15 text-success hover:bg-success/25">Done</button>
        </div>
      </div>

      {session.slots.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {session.slots.map((slot: any, i: number) => {
            const meta = SLOT_META[slot.kind] ?? SLOT_META.notes;
            const Icon = meta.icon;
            return (
              <div key={i} className="flex items-center gap-1 text-[10px] px-2 py-1 rounded-full bg-muted/50">
                <Icon className={`w-3 h-3 ${meta.color}`} />
                <span>{slot.label}</span>
                <span className="text-muted-foreground">· {slot.minutes}m</span>
              </div>
            );
          })}
        </div>
      )}

      {session.reasons.length > 0 && (
        <ul className="text-[10px] text-muted-foreground pl-4 list-disc space-y-0.5">
          {session.reasons.slice(0, 3).map((r: string, i: number) => <li key={i}>{r}</li>)}
        </ul>
      )}
    </div>
  );
}
