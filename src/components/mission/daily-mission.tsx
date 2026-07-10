// Phase 3.1a — AI Daily Mission hero.
//
// Single dashboard surface that answers "What should I do today?".
// Pure composition over the Mission Engine (which is pure composition
// over SIL + Revision + Recommendation engines).

import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Clock, Flame, Rocket, Sparkles, Target, ChevronRight } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth";
import {
  useDailyMission, MISSION_TYPES,
  type MissionType, type MissionTask,
} from "@/lib/mission";
import { useMissionSession } from "@/lib/mission-session";
import { FocusMode } from "@/components/mission/focus-mode";

function firstNameFrom(user: { user_metadata?: { full_name?: string; name?: string }; email?: string } | null): string {
  const meta = user?.user_metadata ?? {};
  const full = (meta.full_name || meta.name || user?.email || "").trim();
  const first = full.split(/[\s@]/)[0];
  return first ? first[0].toUpperCase() + first.slice(1) : "there";
}

export function DailyMissionHero() {
  const [missionType, setMissionType] = useState<MissionType>("standard");
  const { user } = useAuth();
  const m = useDailyMission(missionType);
  const sess = useMissionSession();
  const name = firstNameFrom(user);

  if (m.loading) return <MissionSkeleton />;

  const firstTask = m.tasks[0];

  return (
    <>
    <FocusMode />
    <Card className="border-border/70 bg-card shadow-[var(--shadow-card,0_1px_2px_rgba(0,0,0,0.04))] overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5" /> Today's AI Coach
            </div>
            <CardTitle className="mt-2 text-2xl sm:text-3xl font-bold leading-tight">
              Good day, {name} 👋
            </CardTitle>
            <CardDescription className="mt-1 text-sm sm:text-base leading-relaxed max-w-2xl">
              {m.coachMessage}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Readiness</div>
              <div className="text-2xl font-bold tabular-nums">{m.readiness}%</div>
            </div>
            {m.streak > 0 ? (
              <Badge variant="secondary" className="gap-1 h-9 px-3">
                <Flame className="h-3.5 w-3.5 text-orange-500" /> {m.streak}d
              </Badge>
            ) : null}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Mission-type switcher */}
        <div className="flex flex-wrap gap-1.5">
          {MISSION_TYPES.map((t) => (
            <button
              key={t.key}
              onClick={() => setMissionType(t.key)}
              className={
                "px-3 py-1 rounded-full text-xs font-medium transition border " +
                (missionType === t.key
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-muted-foreground border-border hover:text-foreground hover:border-foreground/40")
              }
              title={t.blurb}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Goal + progress */}
        <div className="rounded-2xl border bg-card/60 p-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Today's goal</div>
              <div className="text-base font-semibold leading-tight mt-0.5">{m.goalLine}</div>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <div className="flex items-center gap-1 text-muted-foreground">
                <Clock className="h-4 w-4" /> ~{m.totalMinutes} min
              </div>
              <div className="flex items-center gap-1 text-muted-foreground">
                <Target className="h-4 w-4" /> {m.tasks.filter(t => t.kind !== "break").length} tasks
              </div>
            </div>
          </div>
          <div className="mt-3 space-y-1">
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>Mission completion</span><span className="tabular-nums">{m.progressPct}%</span>
            </div>
            <Progress value={m.progressPct} className="h-1.5" />
          </div>

          {firstTask ? (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                size="lg"
                className="gap-2"
                onClick={() => sess.start(m.tasks)}
              >
                <Rocket className="h-4 w-4" /> Start mission (Focus Mode)
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/ai/nova"><Sparkles className="h-4 w-4 mr-1.5" /> Ask Raman what's next</Link>
              </Button>
              {sess.isRunning ? (
                <Button size="lg" variant="secondary" onClick={() => sess.start(m.tasks)}>
                  Resume mission
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Timeline */}
        <div className="space-y-2">
          <div className="text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
            Mission timeline
          </div>
          <ol className="space-y-2">
            {m.tasks.map((t, i) => (
              <MissionCard key={t.id} task={t} step={i + 1} />
            ))}
            {m.tasks.length === 0 ? (
              <li className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                Complete a PYQ session or quiz — Anusandhan will personalize your mission from there.
              </li>
            ) : null}
          </ol>
        </div>
      </CardContent>
    </Card>
    </>
  );
}

function MissionSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading today's mission"
      className="rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/5 via-background to-background p-6 space-y-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-3 flex-1 min-w-0">
          <Skeleton className="h-3 w-32 rounded-md" />
          <Skeleton className="h-7 w-2/3 rounded-md" />
          <Skeleton className="h-4 w-full max-w-lg rounded-md" />
        </div>
        <Skeleton className="h-12 w-20 rounded-xl shrink-0" />
      </div>
      <div className="flex gap-1.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-6 w-16 rounded-full" />
        ))}
      </div>
      <div className="rounded-2xl border bg-card/60 p-4 space-y-3">
        <Skeleton className="h-4 w-40 rounded-md" />
        <Skeleton className="h-1.5 w-full rounded-full" />
        <div className="flex gap-2 pt-1">
          <Skeleton className="h-10 w-48 rounded-xl" />
          <Skeleton className="h-10 w-40 rounded-xl" />
        </div>
      </div>
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}


function MissionCard({ task, step }: { task: MissionTask; step: number }) {
  const Icon = typeof task.icon === "function" ? task.icon : Sparkles;
  const isBreak = task.kind === "break";
  return (
    <li
      style={{ animationDelay: `${Math.min(step - 1, 8) * 45}ms` }}
      className={
        "group flex items-start gap-3 rounded-xl border p-3 animate-fade-up motion-reduce:animate-none transition-colors " +
        (isBreak
          ? "bg-muted/40 border-dashed"
          : "bg-background/70 hover:border-primary/60")
      }>

      <div className={
        "shrink-0 h-9 w-9 rounded-xl grid place-items-center " +
        (isBreak ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary")
      }>
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
            Step {step}
          </span>
          <Badge variant={task.priority === 1 ? "default" : task.priority === 2 ? "secondary" : "outline"} className="text-[10px] uppercase h-4 px-1.5">
            P{task.priority}
          </Badge>
          <Badge variant="outline" className="text-[10px] uppercase h-4 px-1.5">
            {task.difficulty}
          </Badge>
        </div>
        <div className="font-medium leading-tight mt-0.5 truncate">{task.title}</div>
        {task.subtitle ? (
          <div className="text-[11px] text-muted-foreground truncate">{task.subtitle}</div>
        ) : null}
        <p className="text-xs text-muted-foreground mt-1 leading-snug">{task.reason}</p>
      </div>
      <div className="shrink-0 flex flex-col items-end gap-2">
        <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
          <Clock className="h-3 w-3" /> {task.minutes}m
        </div>
        {!isBreak ? (
          <Button asChild size="sm" variant="ghost" className="h-7 text-xs gap-1">
            <Link to={task.cta.to}>{task.cta.label} <ChevronRight className="h-3 w-3" /></Link>
          </Button>
        ) : null}
      </div>
    </li>
  );
}
