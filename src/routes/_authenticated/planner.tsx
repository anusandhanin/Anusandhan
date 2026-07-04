import { createFileRoute, Link } from "@tanstack/react-router";
import type { ComponentType, ReactNode } from "react";

// Dynamic hrefs (with query strings, etc.) aren't in the type-safe route union,
// so wrap Link with a loose-typed alias just for those cases.
const HrefLink = Link as unknown as ComponentType<{ to: string; className?: string; children?: ReactNode }>;
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Sparkles, Clock, CheckCircle2, Circle, AlertCircle,
  Brain, ArrowRight, Play,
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
import {
  PageShell, PageHeader, Section, Disclosure, PrimaryActionLink, PrimaryAction,
} from "@/components/ui/page-primitives";

export const Route = createFileRoute("/_authenticated/planner")({
  head: () => ({
    meta: [
      { title: "Study Planner — Anusandhan" },
      { name: "description", content: "A calm daily focus view. Know exactly what to study next." },
    ],
  }),
  component: PlannerBrain,
});

function PlannerBrain() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { stats, mission, recommendations, loading } = useLearningEngine();

  const [mode, setMode] = useState<PlanMode>(() => loadPreferredMode());
  const [tick, setTick] = useState(0);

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

  const focus = useMemo(
    () => plan.tasks.find((t) => !isTaskComplete(plan.date, t.id)) ?? plan.tasks[0] ?? null,
    [plan, tick],
  );

  const tomorrow = week.days.find((d) => d.date > plan.date) ?? null;
  const later = week.days.filter((d) => tomorrow && d.date > tomorrow.date).slice(0, 5);

  function toggleTask(t: PlanTask) {
    const done = !isTaskComplete(plan.date, t.id);
    markTaskComplete(plan.date, t.id, done, t.minutes);
    setTick((x) => x + 1);
    void qc.invalidateQueries({ queryKey: ["planner-due"] });
  }

  const primaryRec = plan.recommendations[0] ?? null;

  return (
    <AppShell>
      <PageShell>
        <PageHeader
          eyebrow="Planner"
          title={plan.greeting}
          subtitle={
            loading
              ? "Reading your learning signals…"
              : focus
                ? "Here's the best thing to study right now."
                : "You're all caught up for today."
          }
          actions={
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as PlanMode)}
              className="h-9 rounded-full border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Study mode"
            >
              {(Object.keys(MODE_META) as PlanMode[]).map((m) => (
                <option key={m} value={m}>{MODE_META[m].label}</option>
              ))}
            </select>
          }
        />

        {/* 1. Today's Focus (Hero) */}
        {focus ? (
          <FocusHero task={focus} progress={progress} total={plan.tasks.length} onStart={() => toggleTask(focus)} done={isTaskComplete(plan.date, focus.id)} />
        ) : (
          <Section tone="surface">
            <div className="text-center py-6">
              <div className="mx-auto mb-3 size-11 rounded-2xl bg-sky-500/10 text-sky-600 grid place-items-center">
                <Sparkles className="size-5" />
              </div>
              <h2 className="font-heading text-lg font-semibold">Nothing to plan yet</h2>
              <p className="text-sm text-muted-foreground mt-1">Start a quiz or open a note — the Planner will learn what you need.</p>
            </div>
          </Section>
        )}

        {/* 2. Today's Timeline */}
        {plan.tasks.length > 0 && (
          <Section title="Today">
            <div className="rounded-2xl border border-border/60 bg-card divide-y divide-border/60 overflow-hidden">
              {plan.tasks.map((t, i) => (
                <TimelineRow key={t.id} task={t} date={plan.date} index={i} onToggle={toggleTask} />
              ))}
            </div>
          </Section>
        )}

        {/* 3. Raman Recommendation */}
        {primaryRec && (
          <Section tone="surface" className="border-sky-500/30 bg-sky-500/[0.04]">
            <div className="flex items-start gap-3">
              <div className="size-9 rounded-xl bg-sky-500/15 text-sky-600 grid place-items-center shrink-0">
                <Brain className="size-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] uppercase tracking-[0.14em] text-sky-700 dark:text-sky-400 font-semibold">Raman recommends</p>
                <p className="text-[15px] mt-1 text-foreground leading-relaxed">{primaryRec}</p>
                {focus?.href && (
                  <HrefLink
                    to={focus.href}
                    className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-sky-600 hover:underline"
                  >
                    Start now <ArrowRight className="size-3.5" />
                  </HrefLink>
                )}
              </div>
            </div>
          </Section>
        )}

        {/* 4. Upcoming */}
        {(tomorrow || later.length > 0) && (
          <Section title="Upcoming">
            <div className="rounded-2xl border border-border/60 bg-card divide-y divide-border/60 overflow-hidden">
              {tomorrow && <UpcomingRow label="Tomorrow" day={tomorrow} />}
              {later.map((d) => {
                const dt = new Date(d.date + "T00:00:00");
                const label = dt.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });
                return <UpcomingRow key={d.date} label={label} day={d} />;
              })}
            </div>
          </Section>
        )}

        {/* 5. Everything Else */}
        <Disclosure label="More" hint="Analytics, trends, signals">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <SignalTile label="Readiness" value={`${Math.round(plan.signals.readiness * 100)}%`} />
            <SignalTile label="Momentum" value={`${Math.round(plan.signals.momentum * 100)}%`} />
            <SignalTile label="Consistency" value={`${Math.round(plan.signals.consistency * 100)}%`} />
            <SignalTile label="Retention" value={`${Math.round(plan.signals.retention * 100)}%`} />
          </div>
          {plan.recommendations.length > 1 && (
            <ul className="mt-5 space-y-2">
              {plan.recommendations.slice(1).map((r, i) => (
                <li key={i} className="text-sm text-muted-foreground leading-relaxed">• {r}</li>
              ))}
            </ul>
          )}
        </Disclosure>
      </PageShell>
    </AppShell>
  );
}

/* ---------------- Focus hero ---------------- */

function FocusHero({
  task, progress, total, onStart, done,
}: {
  task: PlanTask;
  progress: { doneCount: number; percent: number };
  total: number;
  onStart: () => void;
  done: boolean;
}) {
  const meta = TASK_META[task.kind];
  return (
    <section
      aria-label="Today's focus"
      className="rounded-3xl border border-sky-500/30 bg-gradient-to-br from-sky-500/[0.06] to-transparent p-6 sm:p-8"
    >
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] font-semibold text-sky-700 dark:text-sky-400">
        <Sparkles className="size-3.5" /> Today's focus
      </div>
      <h2 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight mt-2 leading-snug">
        {task.title}
      </h2>
      {task.reason && (
        <p className="text-[15px] text-muted-foreground mt-2 leading-relaxed max-w-prose">
          {task.reason}
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium ${meta.tint}`}>
          <span aria-hidden>{meta.emoji}</span> {meta.label}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-muted/60 text-muted-foreground px-2.5 py-1 font-medium">
          <Clock className="size-3" /> {task.minutes} min
        </span>
        {task.priority === "high" && (
          <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 text-destructive px-2.5 py-1 font-medium">
            <AlertCircle className="size-3" /> High priority
          </span>
        )}
      </div>

      <div className="mt-6">
        {task.href ? (
          <PrimaryActionLink to={task.href} size="lg" icon={<Play className="size-4" />}>
            Start studying
          </PrimaryActionLink>
        ) : (
          <PrimaryAction size="lg" icon={<Play className="size-4" />} onClick={onStart}>
            {done ? "Mark as not done" : "Mark started"}
          </PrimaryAction>
        )}
      </div>

      <div className="mt-6">
        <div className="h-1.5 rounded-full bg-muted/60 overflow-hidden" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-sky-500 transition-all duration-500" style={{ width: `${progress.percent}%` }} />
        </div>
        <div className="mt-1.5 text-xs text-muted-foreground">
          {progress.doneCount} of {total} done · {progress.percent}%
        </div>
      </div>
    </section>
  );
}

/* ---------------- Timeline row ---------------- */

function TimelineRow({
  task, date, index, onToggle,
}: {
  task: PlanTask; date: string; index: number; onToggle: (t: PlanTask) => void;
}) {
  const done = isTaskComplete(date, task.id);
  const meta = TASK_META[task.kind];
  const time = slotTime(index);

  const content = (
    <div className={`flex items-center gap-3 px-4 py-3.5 group ${done ? "opacity-60" : ""}`}>
      <button
        type="button"
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggle(task); }}
        aria-pressed={done}
        aria-label={done ? "Mark as not done" : "Mark as done"}
        className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {done
          ? <CheckCircle2 className="size-5 text-sky-600" />
          : <Circle className="size-5 text-muted-foreground group-hover:text-sky-600 transition-colors" />}
      </button>
      <div className="w-14 shrink-0 text-xs text-muted-foreground font-medium tabular-nums">
        {time}
      </div>
      <div className="min-w-0 flex-1">
        <div className={`text-[15px] truncate ${done ? "line-through" : "text-foreground"}`}>
          {task.title}
        </div>
        <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
          <span className="inline-flex items-center gap-1">
            <span aria-hidden>{meta.emoji}</span>{meta.label}
          </span>
          <span>·</span>
          <span>{task.minutes} min</span>
          {task.priority === "high" && (
            <>
              <span>·</span>
              <span className="text-destructive">High</span>
            </>
          )}
        </div>
      </div>
    </div>
  );

  if (task.href) {
    return (
      <HrefLink to={task.href} className="block hover:bg-muted/40 transition-colors">
        {content}
      </HrefLink>
    );
  }
  return content;
}

function slotTime(index: number): string {
  const startHour = 9;
  const hour = (startHour + index) % 24;
  const suffix = hour >= 12 ? "PM" : "AM";
  const h = ((hour + 11) % 12) + 1;
  return `${h}:00 ${suffix}`;
}

/* ---------------- Upcoming row ---------------- */

function UpcomingRow({ label, day }: { label: string; day: DailyPlan }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="text-[15px] text-foreground truncate">{label}</div>
        <div className="text-xs text-muted-foreground mt-0.5">
          {day.tasks.length} task{day.tasks.length === 1 ? "" : "s"} · ~{day.estimatedMinutes} min
          {day.focusTopic ? ` · ${day.focusTopic}` : ""}
        </div>
      </div>
      <div className="text-xs text-muted-foreground shrink-0">
        {MODE_META[day.mode].label}
      </div>
    </div>
  );
}

/* ---------------- Signal tile ---------------- */

function SignalTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/60 p-3">
      <div className="font-heading text-xl font-semibold leading-none tabular-nums">{value}</div>
      <div className="text-[11px] mt-2 text-muted-foreground uppercase tracking-wider">{label}</div>
    </div>
  );
}
