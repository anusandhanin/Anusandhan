/**
 * Mission Control Hero — Planner.
 *
 * Replaces the flat PageHeader with a control-room surface: large timeline,
 * completion ring, focus timer, upcoming tasks preview, streak. Everything
 * derives from data already computed by the host page — no new logic.
 */
import { motion, useReducedMotion } from "framer-motion";
import {
  Clock, Flame, Target, Play, CheckCircle2, Circle, ArrowRight,
  Sparkles, Calendar,
} from "lucide-react";
import { Floating, Pulse, ProgressFill } from "@/components/feature-board/animations/primitives";
import { StudioStatChip } from "@/components/studio-hero/StudioStatChip";
import type { PlanTask, DailyPlan, PlanMode } from "@/lib/ai-daily-plan";
import { MODE_META, TASK_META } from "@/lib/ai-daily-plan";

export interface MissionControlHeroProps {
  plan: DailyPlan;
  focus: PlanTask | null;
  progress: number; // 0..1
  streakDays: number;
  mode: PlanMode;
  onModeChange: (mode: PlanMode) => void;
  onStartFocus: () => void;
  greeting: string;
  tomorrowLabel?: string | null;
}

export function MissionControlHero({
  plan, focus, progress, streakDays, mode, onModeChange,
  onStartFocus, greeting, tomorrowLabel,
}: MissionControlHeroProps) {
  const reduce = useReducedMotion();
  const totalMinutes = plan.tasks.reduce((s, t) => s + (t.minutes ?? 0), 0);
  const completedCount = Math.round(progress * plan.tasks.length);
  const pct = Math.round(progress * 100);

  return (
    <section
      className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-background via-background to-sky-500/[0.05] shadow-[0_20px_80px_-40px_rgba(15,23,42,0.25)]"
      aria-label="Planner Mission Control"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(1200px 400px at 15% -10%, color-mix(in oklab, var(--primary) 12%, transparent), transparent 60%), radial-gradient(900px 400px at 100% 110%, rgba(14,165,233,0.10), transparent 60%)",
        }}
      />

      <div className="relative grid gap-5 p-5 sm:p-6 lg:p-8 xl:grid-cols-[1.35fr_1fr]">
        {/* Left — greeting + focus + timeline */}
        <div className="flex flex-col gap-5">
          <header className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
                Planner · Mission control
              </p>
              <select
                value={mode}
                onChange={(e) => onModeChange(e.target.value as PlanMode)}
                className="h-8 rounded-full border border-border/70 bg-card px-3 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Study mode"
              >
                {(Object.keys(MODE_META) as PlanMode[]).map((m) => (
                  <option key={m} value={m}>{MODE_META[m].label}</option>
                ))}
              </select>
            </div>
            <h1 className="font-heading text-3xl leading-tight tracking-tight md:text-4xl xl:text-[42px]">
              {greeting}
            </h1>
            <p className="max-w-xl text-sm text-muted-foreground md:text-[15px]">
              {focus
                ? "Here's the best thing to study right now."
                : "You're all caught up for today."}
            </p>
          </header>

          <div className="flex flex-wrap items-center gap-2">
            <StudioStatChip label="Today's completion" value={`${pct}%`} tone={pct >= 66 ? "success" : "default"} />
            <StudioStatChip label="Tasks" value={`${completedCount}/${plan.tasks.length}`} />
            <StudioStatChip label="Budget" value={`${totalMinutes}m`} />
            <StudioStatChip label="Streak" value={`${streakDays}d`} tone="warm" />
          </div>

          {/* What should I study next? */}
          {focus ? (
            <div className="rounded-2xl border border-primary/30 bg-primary/[0.06] p-4">
              <div className="flex items-start gap-3">
                <Pulse duration={3}>
                  <div className="size-11 shrink-0 rounded-2xl bg-primary text-primary-foreground grid place-items-center">
                    <Target className="size-5" />
                  </div>
                </Pulse>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-primary">Next up</p>
                  <p className="mt-0.5 truncate text-lg font-semibold">{focus.title}</p>
                  <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                    <Clock className="size-3.5" /> {focus.minutes ?? 15}m ·{" "}
                    <span>{TASK_META[focus.type]?.label ?? focus.type}</span>
                  </p>
                </div>
                <button
                  onClick={onStartFocus}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
                >
                  <Play className="size-3.5" /> Start focus
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-border/60 bg-card/70 p-4 text-center">
              <Sparkles className="mx-auto size-5 text-sky-500" />
              <p className="mt-1.5 text-sm font-medium">Nothing to plan yet</p>
              <p className="text-xs text-muted-foreground">Start a quiz or open a note — Planner learns from there.</p>
            </div>
          )}

          {/* Animated timeline of today's blocks */}
          <TimelineStrip tasks={plan.tasks} reduce={reduce} />
        </div>

        {/* Right — completion ring + upcoming */}
        <div className="relative flex flex-col gap-4">
          <div className="relative flex items-center justify-center rounded-2xl border border-border/60 bg-card/70 p-5 backdrop-blur-sm">
            <CompletionRing pct={pct} reduce={reduce} />
            <Floating amplitude={3} duration={7} className="absolute right-4 top-4">
              <div className="rounded-full border border-border/60 bg-background/85 px-2.5 py-1 text-[11px] font-semibold text-orange-600 shadow-sm backdrop-blur">
                <Flame className="mr-1 inline size-3" />
                {streakDays}d streak
              </div>
            </Floating>
          </div>

          {/* Upcoming preview */}
          <div className="rounded-2xl border border-border/60 bg-card/70 p-4 backdrop-blur-sm">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                <Calendar className="mr-1 inline size-3" /> Coming next
              </p>
              {tomorrowLabel && (
                <span className="text-[11px] text-muted-foreground">{tomorrowLabel}</span>
              )}
            </div>
            <ul className="flex flex-col gap-1.5">
              {plan.tasks.slice(0, 3).map((t) => (
                <li key={t.id} className="flex items-center gap-2 text-[13px]">
                  <Circle className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate">{t.title}</span>
                  <span className="text-[11px] text-muted-foreground">{t.minutes ?? 15}m</span>
                </li>
              ))}
              {plan.tasks.length === 0 && (
                <li className="text-xs text-muted-foreground">No tasks scheduled.</li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Timeline strip: animated schedule blocks ---------- */

function TimelineStrip({ tasks, reduce }: { tasks: PlanTask[]; reduce: boolean | null }) {
  const total = Math.max(60, tasks.reduce((s, t) => s + (t.minutes ?? 15), 0));
  const palette = ["#3b82f6", "#0ea5e9", "#10b981", "#f59e0b", "#a855f7", "#f97316"];
  return (
    <div className="rounded-2xl border border-border/60 bg-card/70 p-3 backdrop-blur-sm">
      <div className="mb-2 flex items-center justify-between px-1">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Today's timeline</p>
        <span className="text-[11px] text-muted-foreground">{total}m</span>
      </div>
      {tasks.length === 0 ? (
        <div className="h-6 rounded-full bg-muted/50" />
      ) : (
        <div className="flex h-8 overflow-hidden rounded-xl border border-border/50">
          {tasks.map((t, i) => {
            const w = ((t.minutes ?? 15) / total) * 100;
            return (
              <motion.div
                key={t.id}
                className="relative h-full first:rounded-l-xl last:rounded-r-xl"
                style={{ width: `${w}%`, background: palette[i % palette.length] }}
                initial={reduce ? false : { width: 0, opacity: 0 }}
                animate={{ width: `${w}%`, opacity: 0.85 }}
                transition={{ duration: 0.7, delay: i * 0.08, ease: [0.4, 0, 0.2, 1] }}
                title={`${t.title} · ${t.minutes ?? 15}m`}
              />
            );
          })}
        </div>
      )}
      <div className="mt-2">
        <ProgressFill color="hsl(var(--primary))" height={3} duration={7} />
      </div>
    </div>
  );
}

/* ---------- Completion ring ---------- */

function CompletionRing({ pct, reduce }: { pct: number; reduce: boolean | null }) {
  const size = 180;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = c * (1 - clamped / 100);

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(15,23,42,0.08)" strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r}
          stroke="hsl(var(--primary))"
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          initial={reduce ? false : { strokeDashoffset: c }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.4, ease: [0.4, 0, 0.2, 1] }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="text-center">
          <div className="font-heading text-4xl font-bold tabular-nums">{clamped}%</div>
          <div className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">Today</div>
        </div>
      </div>
    </div>
  );
}
