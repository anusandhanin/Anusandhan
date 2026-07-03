import { createFileRoute, Link } from "@tanstack/react-router";
import type { ComponentType, ReactNode } from "react";

// Dynamic hrefs (with query strings, etc.) aren't in the type-safe route union,
// so wrap Link with a loose-typed alias just for those cases.
const HrefLink = Link as unknown as ComponentType<{ to: string; className?: string; children?: ReactNode }>;
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Sparkles, Clock, ChevronRight, RefreshCw, Calendar as CalIcon,
  ListChecks, LayoutList, CheckCircle2, Circle, AlertCircle, Flame,
  Brain, Target, TrendingUp, Zap, ArrowRight,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { useLearningEngine } from "@/lib/learning-engine";
import {
  buildDailyPlan, buildWeekPlan, computeProgress, countDueFlashcards,
  isTaskComplete, markTaskComplete, retentionSignal,
  loadPreferredMode, savePreferredMode,
  MODE_META, TASK_META,
  type PlanMode, type PlanTask, type DailyPlan,
} from "@/lib/ai-daily-plan";

export const Route = createFileRoute("/_authenticated/planner")({
  head: () => ({
    meta: [
      { title: "Study Planner — Anusandhan" },
      { name: "description", content: "Your AI academic secretary. A personalized study plan that adapts every day." },
    ],
  }),
  component: PlannerBrain,
});

type Tab = "today" | "week" | "agenda";

function PlannerBrain() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { stats, mission, recommendations, loading } = useLearningEngine();

  const [mode, setMode] = useState<PlanMode>(() => loadPreferredMode());
  const [tab, setTab] = useState<Tab>("today");
  const [tick, setTick] = useState(0); // triggers re-computation after completion toggles

  useEffect(() => { savePreferredMode(mode); }, [mode]);

  const displayName = user?.user_metadata?.full_name ?? user?.email?.split("@")[0] ?? null;

  const { data: due = 0 } = useQuery({
    queryKey: ["planner-due", user?.id],
    enabled: !!user,
    queryFn: () => countDueFlashcards(user!.id),
    staleTime: 60_000,
  });

  const { data: retention = 0.8 } = useQuery({
    queryKey: ["planner-retention", user?.id],
    enabled: !!user,
    queryFn: () => retentionSignal(user!.id),
    staleTime: 5 * 60_000,
  });

  const budgetMinutes = Math.max(20, Number(mission?.estimated_minutes ?? 60));

  const plan: DailyPlan = useMemo(() => buildDailyPlan({
    userId: user?.id ?? null,
    displayName,
    mode,
    budgetMinutes,
    stats,
    mission,
    recommendations,
    dueFlashcards: due,
    retention,
  }), [user?.id, displayName, mode, budgetMinutes, stats, mission, recommendations, due, retention, tick]);

  const week = useMemo(() => buildWeekPlan({
    userId: user?.id ?? null,
    displayName,
    mode,
    budgetMinutes,
    stats,
    mission,
    recommendations,
    dueFlashcards: due,
    retention,
  }), [user?.id, displayName, mode, budgetMinutes, stats, mission, recommendations, due, retention, tick]);

  const progress = computeProgress(plan);

  function toggleTask(t: PlanTask) {
    const done = !isTaskComplete(plan.date, t.id);
    markTaskComplete(plan.date, t.id, done, t.minutes);
    setTick((x) => x + 1);
    void qc.invalidateQueries({ queryKey: ["planner-due"] });
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6 pb-24">
        {/* Hero */}
        <section
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white p-6 sm:p-8 shadow-xl shadow-indigo-500/20"
          aria-labelledby="planner-heading"
        >
          <div className="absolute -right-20 -top-20 size-72 rounded-full bg-white/10 blur-3xl" aria-hidden />
          <div className="relative">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold opacity-90">
              <Sparkles className="size-3.5" /> AI Study Planner · Your Brain
            </div>
            <h1 id="planner-heading" className="font-heading text-2xl sm:text-3xl font-extrabold mt-1">
              {plan.greeting}
            </h1>
            <p className="text-sm sm:text-base opacity-90 mt-1.5 max-w-xl">
              {loading ? "Reading your learning signals…" :
                plan.focusTopic
                  ? <>Today's Brain plan focuses on <span className="font-bold">{plan.focusTopic}</span>.</>
                  : <>Today's Brain plan is ready.</>}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 font-semibold">
                <Clock className="size-3.5" /> ~{plan.estimatedMinutes} min
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 font-semibold">
                <ListChecks className="size-3.5" /> {plan.tasks.length} task{plan.tasks.length === 1 ? "" : "s"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 font-semibold">
                {MODE_META[plan.mode].icon} {MODE_META[plan.mode].label}
              </span>
              <button
                type="button"
                onClick={() => setTick((x) => x + 1)}
                className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 transition px-3 py-1 font-semibold"
                aria-label="Regenerate plan"
              >
                <RefreshCw className="size-3.5" /> Adapt
              </button>
            </div>

            <div className="mt-4 h-2 rounded-full bg-white/25 overflow-hidden" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full bg-white transition-all duration-700" style={{ width: `${progress.percent}%` }} />
            </div>
            <div className="mt-1.5 text-xs opacity-90 font-medium">
              {progress.doneCount} of {plan.tasks.length} done · {progress.percent}%
            </div>
          </div>
        </section>

        {/* Mode selector */}
        <section aria-label="Study modes">
          <div className="flex items-center gap-2 mb-2 px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Study mode</span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1 scrollbar-none">
            {(Object.keys(MODE_META) as PlanMode[]).map((m) => {
              const meta = MODE_META[m];
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  aria-pressed={active}
                  className={`shrink-0 rounded-2xl border px-3 py-2 text-left transition ${
                    active
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-border bg-card hover:border-brand/40 hover:bg-brand-soft/40"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-sm font-bold">
                    <span aria-hidden>{meta.icon}</span>{meta.label}
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 max-w-[180px]">{meta.desc}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Recommendations */}
        {plan.recommendations.length > 0 && (
          <section aria-label="Smart recommendations" className="rounded-3xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 mb-3">
              <div className="size-8 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white grid place-items-center shadow-sm">
                <Brain className="size-4" />
              </div>
              <div>
                <h2 className="font-heading text-base font-extrabold">Raman recommends</h2>
                <p className="text-xs text-muted-foreground">Evidence-based hints from your Learning Engine.</p>
              </div>
            </div>
            <ul className="space-y-2">
              {plan.recommendations.map((r, i) => (
                <li key={i} className="flex items-start gap-2 text-sm">
                  <Zap className="size-4 mt-0.5 shrink-0 text-amber-500" aria-hidden />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Tabs */}
        <div role="tablist" aria-label="Planner views" className="flex gap-1 rounded-2xl bg-muted p-1 w-full sm:w-fit">
          {([
            { id: "today", label: "Today", icon: Target },
            { id: "week", label: "Week", icon: CalIcon },
            { id: "agenda", label: "Agenda", icon: LayoutList },
          ] as const).map((t) => {
            const active = tab === t.id;
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  active ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="size-4" />{t.label}
              </button>
            );
          })}
        </div>

        {tab === "today" && <TodayView plan={plan} onToggle={toggleTask} />}
        {tab === "week" && <WeekView week={week} today={plan.date} />}
        {tab === "agenda" && <AgendaView week={week} onToggle={toggleTask} today={plan.date} />}

        {/* Signals mini dashboard */}
        <section aria-label="Productivity signals" className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <SignalCard icon={Target} tint="emerald" label="Exam readiness" value={`${Math.round(plan.signals.readiness * 100)}%`} />
          <SignalCard icon={TrendingUp} tint="blue" label="Momentum" value={`${Math.round(plan.signals.momentum * 100)}%`} />
          <SignalCard icon={Flame} tint="orange" label="Consistency" value={`${Math.round(plan.signals.consistency * 100)}%`} />
          <SignalCard icon={Brain} tint="violet" label="Retention" value={`${Math.round(plan.signals.retention * 100)}%`} />
        </section>
      </div>
    </AppShell>
  );
}

// -------------------- Today --------------------

function TodayView({ plan, onToggle }: { plan: DailyPlan; onToggle: (t: PlanTask) => void }) {
  if (plan.tasks.length === 0) {
    return (
      <section className="rounded-3xl border border-dashed border-border bg-card p-10 text-center">
        <div className="mx-auto size-12 rounded-2xl bg-brand-soft text-brand grid place-items-center mb-3">
          <Sparkles className="size-5" />
        </div>
        <h3 className="font-heading text-lg font-extrabold">Nothing to plan yet</h3>
        <p className="text-sm text-muted-foreground mt-1">Start a quiz or open a note — the Brain will learn what you need.</p>
      </section>
    );
  }
  return (
    <section aria-label="Today's tasks" className="space-y-3">
      {plan.tasks.map((t) => (
        <TaskRow key={t.id} task={t} date={plan.date} onToggle={onToggle} />
      ))}
    </section>
  );
}

function TaskRow({ task, date, onToggle }: { task: PlanTask; date: string; onToggle: (t: PlanTask) => void }) {
  const done = isTaskComplete(date, task.id);
  const meta = TASK_META[task.kind];
  return (
    <article
      className={`group rounded-2xl border bg-card p-4 transition ${
        done ? "border-emerald-500/30 bg-emerald-50/30 dark:bg-emerald-950/20" : "border-border hover:border-brand/40"
      }`}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => onToggle(task)}
          aria-pressed={done}
          aria-label={done ? "Mark task as not done" : "Mark task as done"}
          className="mt-0.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-full"
        >
          {done
            ? <CheckCircle2 className="size-6 text-emerald-500" />
            : <Circle className="size-6 text-muted-foreground group-hover:text-brand transition" />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${meta.tint}`}>
              <span aria-hidden>{meta.emoji}</span>{meta.label}
            </span>
            {task.priority === "high" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 text-destructive px-2 py-0.5 text-[11px] font-bold">
                <AlertCircle className="size-3" /> High
              </span>
            )}
            {task.redistributed && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 px-2 py-0.5 text-[11px] font-bold">
                Rolled over
              </span>
            )}
            <span className="ml-auto inline-flex items-center gap-1 text-xs text-muted-foreground font-semibold">
              <Clock className="size-3" /> {task.minutes} min
            </span>
          </div>
          <h3 className={`mt-1.5 font-semibold text-[15px] leading-snug ${done ? "line-through text-muted-foreground" : ""}`}>
            {task.title}
          </h3>
          {task.reason && (
            <p className="text-xs text-muted-foreground mt-1">{task.reason}</p>
          )}
          {task.href && (
            <HrefLink
              to={task.href}
              className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline"
            >
              Open <ArrowRight className="size-3" />
            </HrefLink>
          )}
        </div>
      </div>
    </article>
  );
}

// -------------------- Week --------------------

function WeekView({ week, today }: { week: { days: DailyPlan[]; totalMinutes: number }; today: string }) {
  return (
    <section aria-label="This week" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {week.days.map((d) => {
        const dt = new Date(d.date + "T00:00:00");
        const isToday = d.date === today;
        const weekday = dt.toLocaleDateString(undefined, { weekday: "short" });
        const day = dt.toLocaleDateString(undefined, { day: "numeric", month: "short" });
        return (
          <article
            key={d.date}
            className={`rounded-2xl border p-4 transition ${
              isToday ? "border-brand bg-brand-soft/40" : "border-border bg-card hover:border-brand/40"
            }`}
          >
            <div className="flex items-baseline justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-widest font-bold text-muted-foreground">{weekday}</div>
                <div className="font-heading text-lg font-extrabold">{day}</div>
              </div>
              <div className="text-xs text-muted-foreground font-semibold inline-flex items-center gap-1">
                <Clock className="size-3" /> {d.estimatedMinutes} min
              </div>
            </div>
            <div className="mt-2 text-xs text-muted-foreground">
              {MODE_META[d.mode].icon} {MODE_META[d.mode].label}
            </div>
            <ul className="mt-3 space-y-1.5">
              {d.tasks.slice(0, 4).map((t) => {
                const m = TASK_META[t.kind];
                return (
                  <li key={t.id} className="flex items-center gap-2 text-sm">
                    <span className={`inline-flex size-5 items-center justify-center rounded-md text-[11px] ${m.tint}`} aria-hidden>{m.emoji}</span>
                    <span className="truncate">{t.title}</span>
                  </li>
                );
              })}
              {d.tasks.length > 4 && (
                <li className="text-xs text-muted-foreground pl-7">+{d.tasks.length - 4} more</li>
              )}
            </ul>
          </article>
        );
      })}
    </section>
  );
}

// -------------------- Agenda --------------------

function AgendaView({
  week, today, onToggle,
}: { week: { days: DailyPlan[]; totalMinutes: number }; today: string; onToggle: (t: PlanTask) => void }) {
  return (
    <section aria-label="Agenda" className="space-y-5">
      {week.days.map((d) => {
        const dt = new Date(d.date + "T00:00:00");
        const label = d.date === today
          ? "Today"
          : dt.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });
        return (
          <div key={d.date}>
            <div className="sticky top-0 z-10 bg-background/85 backdrop-blur py-2 px-1 mb-1.5 flex items-center gap-2">
              <h3 className="font-heading text-sm font-extrabold uppercase tracking-wider">{label}</h3>
              <span className="text-xs text-muted-foreground">· ~{d.estimatedMinutes} min</span>
            </div>
            <div className="space-y-2">
              {d.tasks.map((t) => (
                <TaskRow key={t.id} task={t} date={d.date} onToggle={onToggle} />
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}

// -------------------- Signal --------------------

function SignalCard({ icon: Icon, tint, label, value }: {
  icon: any; tint: "emerald" | "blue" | "orange" | "violet"; label: string; value: string;
}) {
  const tintMap = {
    emerald: "from-emerald-500 to-teal-500",
    blue:    "from-blue-500 to-indigo-500",
    orange:  "from-orange-500 to-rose-500",
    violet:  "from-violet-500 to-fuchsia-500",
  } as const;
  return (
    <div className="rounded-2xl border border-border bg-card p-3.5">
      <div className={`size-8 rounded-xl bg-gradient-to-br ${tintMap[tint]} text-white grid place-items-center shadow-sm`}>
        <Icon className="size-4" />
      </div>
      <div className="mt-2 font-heading text-xl font-extrabold leading-none">{value}</div>
      <div className="text-[11px] mt-1 text-muted-foreground font-semibold uppercase tracking-wider">{label}</div>
    </div>
  );
}
