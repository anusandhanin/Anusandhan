/**
 * Learning Command Center Hero — evolves the static Learning Hub hero
 * into a live command center reflecting the student's real progress.
 *
 * Additive: only the top hero is swapped. Everything else on the page
 * (SmartNextAction, Revision, Knowledge Graph, etc.) is untouched.
 */
import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight, Flame, BookOpen, Target, Sparkles, TrendingUp,
  Layers, Clock, Brain,
} from "lucide-react";
import { Floating, Pulse, DrawPath, ProgressFill } from "@/components/feature-board/animations/primitives";
import { StudioStatChip } from "@/components/studio-hero/StudioStatChip";
import type { LearningHubData } from "@/lib/learning-engine.functions";
import { AnimatedCounter } from "@/components/ui/animated-counter";

export function LearningCommandCenterHero({
  name,
  data,
}: {
  name: string;
  data: LearningHubData;
}) {
  const reduce = useReducedMotion();
  const o = data.overview;
  const accuracy = o.questions_attempted ? Math.round((o.correct / o.questions_attempted) * 100) : 0;
  const last = data.recent.find((e) => e.topic || e.subject);
  const continueTitle = last?.topic ?? last?.subject ?? null;
  const continueSubject = last?.subject ?? last?.source ?? null;

  return (
    <section
      className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-background via-background to-primary/[0.05] shadow-[0_20px_80px_-40px_rgba(15,23,42,0.25)]"
      aria-label="Learning Command Center"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(1200px 400px at 15% -10%, color-mix(in oklab, var(--primary) 14%, transparent), transparent 60%), radial-gradient(900px 400px at 100% 110%, color-mix(in oklab, var(--primary) 8%, transparent), transparent 60%)",
        }}
      />

      <div className="relative grid gap-6 p-5 sm:p-6 lg:p-8 xl:grid-cols-[1.4fr_1fr]">
        {/* Left — greeting + continue + stats */}
        <div className="flex flex-col gap-5">
          <header className="flex flex-col gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
              Learning Command Center
            </p>
            <h1 className="font-heading text-3xl leading-tight tracking-tight md:text-4xl xl:text-[42px]">
              Welcome back, {name}
            </h1>
            <p className="max-w-xl text-sm text-muted-foreground md:text-[15px]">
              Everything you've learned, created and mastered lives here — updated with every session.
            </p>
          </header>

          <div className="flex flex-wrap items-center gap-2">
            <StudioStatChip label="Streak" value={`${o.streak_days}d`} tone="warm" />
            <StudioStatChip label="Accuracy" value={o.questions_attempted ? `${accuracy}%` : "—"} tone="success" />
            <StudioStatChip label="Questions" value={o.questions_attempted.toLocaleString()} />
            <StudioStatChip label="Events" value={o.total_events.toLocaleString()} />
          </div>

          {/* Continue Learning — the "answer" to what's next */}
          <div className="rounded-2xl border border-border/60 bg-card/80 p-4 backdrop-blur-sm">
            <div className="flex items-start gap-3">
              <div className="size-10 shrink-0 rounded-xl bg-primary/10 text-primary grid place-items-center">
                <BookOpen className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Continue learning</p>
                <p className="mt-0.5 truncate text-lg font-semibold">
                  {continueTitle ?? "Pick a starting point"}
                </p>
                {continueSubject && (
                  <p className="truncate text-xs text-muted-foreground">{continueSubject}</p>
                )}
              </div>
              <Link to="/classroom">
                <button className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90">
                  Resume <ArrowRight className="size-3.5" />
                </button>
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link to="/classroom">
              <button className="inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-4 text-sm font-semibold text-background transition hover:opacity-90">
                Open classroom <ArrowRight className="size-4" />
              </button>
            </Link>
            <Link to="/ask-raman">
              <button className="inline-flex h-10 items-center gap-2 rounded-full border border-border/70 bg-background px-4 text-sm font-medium transition hover:bg-muted">
                <Sparkles className="size-4" /> Ask Raman
              </button>
            </Link>
            <Link to="/planner">
              <button className="inline-flex h-10 items-center gap-2 rounded-full border border-border/70 bg-background px-4 text-sm font-medium transition hover:bg-muted">
                <Target className="size-4" /> Today's plan
              </button>
            </Link>
          </div>
        </div>

        {/* Right — animated command panel */}
        <div className="relative min-h-[320px] overflow-hidden rounded-2xl border border-border/60 bg-card/60 backdrop-blur-sm">
          <CommandPanelStage data={data} accuracy={accuracy} reduce={reduce} />
        </div>
      </div>
    </section>
  );
}

function CommandPanelStage({
  data, accuracy, reduce,
}: { data: LearningHubData; accuracy: number; reduce: boolean | null }) {
  const o = data.overview;

  // roadmap: last 7 days of activity from timeline
  const days = (data.timeline ?? []).slice(-7);
  const maxDay = Math.max(1, ...days.map((d: any) => d.count ?? 0));

  return (
    <div className="relative h-full min-h-[320px] w-full p-4">
      {/* backdrop */}
      <svg viewBox="0 0 400 320" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <pattern id="lc-dots" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill="rgba(15,23,42,0.05)" />
          </pattern>
        </defs>
        <rect width="400" height="320" fill="url(#lc-dots)" />
        <DrawPath d="M 20 260 Q 100 200 180 220 T 380 140" stroke="rgba(37,99,235,0.55)" strokeWidth={2} duration={7} />
      </svg>

      <div className="relative grid h-full grid-cols-2 grid-rows-[auto_auto_1fr] gap-3">
        {/* streak card */}
        <Floating amplitude={3} duration={6}>
          <MiniCard icon={<Flame className="size-4 text-orange-500" />} label="Streak">
            <div className="flex items-baseline gap-1">
              <AnimatedCounter value={o.streak_days} className="font-heading text-2xl font-bold" />
              <span className="text-xs text-muted-foreground">days</span>
            </div>
          </MiniCard>
        </Floating>

        {/* mastery pulse */}
        <Floating amplitude={3} duration={6} delay={0.4}>
          <MiniCard icon={<Brain className="size-4 text-primary" />} label="Mastery">
            <Pulse duration={4}>
              <div className="flex items-baseline gap-1">
                <AnimatedCounter value={accuracy} className="font-heading text-2xl font-bold" />
                <span className="text-xs text-muted-foreground">%</span>
              </div>
            </Pulse>
            <div className="mt-2">
              <ProgressFill color="hsl(var(--primary))" height={4} duration={7} />
            </div>
          </MiniCard>
        </Floating>

        {/* today's goal */}
        <MiniCard icon={<Target className="size-4 text-emerald-500" />} label="Today's goal">
          <div className="text-[13px] font-medium">Complete 1 revision block</div>
          <div className="mt-2">
            <ProgressFill color="hsl(142 71% 45%)" height={4} duration={6} delay={0.5} />
          </div>
        </MiniCard>

        {/* upcoming revision */}
        <MiniCard icon={<Clock className="size-4 text-amber-500" />} label="Next revision">
          <div className="text-[13px] font-medium">
            {data.recent[0]?.topic ?? "No cards due"}
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">Spaced repetition</div>
        </MiniCard>

        {/* animated roadmap — last 7 days */}
        <div className="col-span-2 rounded-xl border border-border/60 bg-background/70 p-3">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Last 7 days</p>
            <TrendingUp className="size-3.5 text-primary" />
          </div>
          <div className="mt-2 flex h-14 items-end gap-1.5">
            {(days.length ? days : Array.from({ length: 7 }, () => ({ count: 0 }))).slice(-7).map((d: any, i: number) => {
              const h = Math.max(4, Math.round(((d.count ?? 0) / maxDay) * 48));
              return (
                <motion.div
                  key={i}
                  className="flex-1 rounded-t-md bg-gradient-to-t from-primary/60 to-primary/30"
                  initial={reduce ? false : { height: 0 }}
                  animate={{ height: h }}
                  transition={{ duration: 0.7, delay: i * 0.06, ease: [0.4, 0, 0.2, 1] }}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniCard({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border/60 bg-background/80 p-3 backdrop-blur-sm">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        {icon} {label}
      </div>
      <div className="mt-1">{children}</div>
    </div>
  );
}
