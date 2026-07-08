// Phase 3.1b — Focus Mode overlay.
//
// Full-screen distraction-free companion for a running Daily Mission.
// Renders on top of the app shell (fixed-position dialog) so the sidebar,
// header and analytics stay hidden while the student studies. Every task
// completion invalidates SIL/Recommendations/Revision via the Learning
// Event Bus — the mission continues to adapt as the student progresses.

import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Check, Clock, Coffee, Droplets, Eye, MessageSquare,
  Pause, Play, RefreshCw, SkipForward, Sparkles, Timer, X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useMissionSession } from "@/lib/mission-session";
import { useRecommendations } from "@/components/recommendations/next-actions";
import type { MissionTask } from "@/lib/mission";

/* ------------------------- coach message ------------------------- */
function coachLine(args: { completed: number; total: number; current?: MissionTask | null }): string {
  const { completed, total, current } = args;
  if (!current) return "Mission complete — beautifully done. 🎉";
  if (completed === 0) return `Let's start with "${current.title}". Give it your full attention for ${current.minutes} minutes.`;
  if (completed >= 2 && current.difficulty === "easy") return "You've cleared the hardest work — this next one is a quick win.";
  if (current.difficulty === "hard") return `Momentum's good. This next task is denser — protect your focus for ${current.minutes} minutes.`;
  if (completed + 1 === total) return "Last task — finish strong and lock in today's readiness gain.";
  return `${completed}/${total} done. Keep the rhythm — up next: ${current.title}.`;
}

/* ------------------------- timer hook ------------------------- */
function useTaskTimer(startedAt: number | null, running: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [running]);
  const elapsedSec = startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0;
  return elapsedSec;
}

function mmss(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/* ------------------------- overlay ------------------------- */
export function FocusMode() {
  const sess = useMissionSession();
  const [paused, setPaused] = useState(false);
  const [showReplace, setShowReplace] = useState(false);
  const recs = useRecommendations();
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const running = sess.isRunning || sess.isComplete;
  const elapsedSec = useTaskTimer(
    sess.state?.taskStartedAt ?? null,
    !!sess.state?.taskStartedAt && !paused && !sess.onBreak && sess.isRunning,
  );
  const targetSec = (sess.currentTask?.minutes ?? 5) * 60;

  // Lock body scroll while Focus Mode is open
  useEffect(() => {
    if (!running || typeof document === "undefined") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [running]);

  // Keyboard shortcuts: Esc closes, Space pauses, N skips
  useEffect(() => {
    if (!running) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") sess.abandon();
      if (e.key.toLowerCase() === "p" || e.code === "Space") { e.preventDefault(); setPaused((p) => !p); }
      if (e.key.toLowerCase() === "n") { if (sess.currentTask) sess.skip(sess.currentTask.id); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [running, sess]);

  if (!running) return null;
  const st = sess.state!;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Focus Mode"
      className="fixed inset-0 z-[100] bg-background/95 backdrop-blur-xl overflow-y-auto"
    >
      <div className="max-w-2xl mx-auto min-h-full flex flex-col p-4 sm:p-8">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-primary">
            <Sparkles className="h-3.5 w-3.5" /> Focus Mode
          </div>
          <Button ref={closeBtnRef} onClick={sess.abandon} variant="ghost" size="sm" className="gap-1">
            <X className="h-4 w-4" /> Exit
          </Button>
        </div>

        {/* Progress */}
        <div className="mt-6 space-y-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{sess.completedCount} of {sess.taskCount} tasks · ~{sess.remainingMinutes} min remaining</span>
            <span className="tabular-nums">{sess.progressPct}%</span>
          </div>
          <Progress value={sess.progressPct} className="h-1.5" />
        </div>

        {/* Body */}
        {sess.isComplete ? (
          <CompletionSummary sess={sess} />
        ) : sess.onBreak ? (
          <BreakScreen onResume={sess.endBreak} />
        ) : sess.currentTask ? (
          <ActiveTask
            task={sess.currentTask}
            coach={coachLine({ completed: sess.completedCount, total: sess.taskCount, current: sess.currentTask })}
            elapsedSec={elapsedSec}
            targetSec={targetSec}
            paused={paused}
            onTogglePause={() => setPaused((p) => !p)}
            onComplete={() => { setPaused(false); sess.complete(sess.currentTask!.id); }}
            onSkip={() => sess.skip(sess.currentTask!.id)}
            onReplace={() => setShowReplace(true)}
          />
        ) : null}

        {/* Up next */}
        {!sess.isComplete && !sess.onBreak && st.tasks[st.currentIndex + 1] ? (
          <div className="mt-6 rounded-2xl border bg-card/60 p-3 text-sm">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Up next</div>
            <div className="mt-0.5 font-medium truncate">{st.tasks[st.currentIndex + 1].title}</div>
          </div>
        ) : null}

        {/* Replace picker */}
        {showReplace && sess.currentTask ? (
          <ReplacePicker
            currentId={sess.currentTask.id}
            options={(recs.data ?? [])
              .filter((r) => r.cta.to !== sess.currentTask!.cta.to)
              .slice(0, 5)
              .map((r): MissionTask => ({
                id: `rec-${r.id}`,
                kind: sess.currentTask!.kind,
                icon: sess.currentTask!.icon,
                title: r.title,
                subtitle: r.topic ? [r.topic.subject, r.topic.chapter].filter(Boolean).join(" · ") : undefined,
                reason: r.reason,
                benefit: r.benefit,
                minutes: r.estimated_minutes,
                difficulty: sess.currentTask!.difficulty,
                priority: r.priority,
                cta: r.cta,
              }))}
            onPick={(t) => { sess.replace(sess.currentTask!.id, t); setShowReplace(false); }}
            onClose={() => setShowReplace(false)}
          />
        ) : null}
      </div>
    </div>
  );
}

/* ------------------------- pieces ------------------------- */
function ActiveTask({
  task, coach, elapsedSec, targetSec, paused,
  onTogglePause, onComplete, onSkip, onReplace,
}: {
  task: MissionTask; coach: string; elapsedSec: number; targetSec: number; paused: boolean;
  onTogglePause: () => void; onComplete: () => void; onSkip: () => void; onReplace: () => void;
}) {
  const Icon = task.icon ?? Sparkles;
  const timerPct = Math.min(100, Math.round((elapsedSec / targetSec) * 100));

  return (
    <div className="flex-1 flex flex-col justify-center py-8 space-y-6">
      {/* Coach */}
      <div className="flex items-start gap-3 rounded-2xl border bg-primary/5 p-4">
        <div className="h-9 w-9 rounded-xl bg-primary text-primary-foreground grid place-items-center shrink-0">
          <Sparkles className="h-4 w-4" />
        </div>
        <p className="text-sm leading-relaxed">{coach}</p>
      </div>

      {/* Task hero */}
      <div className="text-center space-y-3">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-primary/10 text-primary grid place-items-center">
          <Icon className="h-6 w-6" />
        </div>
        <div className="flex justify-center gap-2 flex-wrap">
          <Badge variant={task.priority === 1 ? "default" : task.priority === 2 ? "secondary" : "outline"}>
            P{task.priority}
          </Badge>
          <Badge variant="outline" className="uppercase">{task.difficulty}</Badge>
          <Badge variant="outline" className="gap-1"><Clock className="h-3 w-3" /> {task.minutes} min</Badge>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold leading-tight text-balance">{task.title}</h1>
        {task.subtitle ? <div className="text-sm text-muted-foreground">{task.subtitle}</div> : null}
        <p className="text-sm text-muted-foreground max-w-md mx-auto">{task.reason}</p>
      </div>

      {/* Timer */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><Timer className="h-3 w-3" /> {paused ? "Paused" : "Focusing"}</span>
          <span className="tabular-nums font-mono">{mmss(elapsedSec)} / {mmss(targetSec)}</span>
        </div>
        <Progress value={timerPct} className="h-1" />
      </div>

      {/* Primary CTA — opens the studio in a new tab so Focus Mode stays intact */}
      <div className="flex flex-col gap-2">
        <Button asChild size="lg" className="w-full">
          <a href={task.cta.to} target="_blank" rel="noopener noreferrer">
            {task.cta.label}
          </a>
        </Button>
        <div className="grid grid-cols-3 gap-2">
          <Button onClick={onComplete} variant="default" size="sm" className="gap-1">
            <Check className="h-4 w-4" /> Done
          </Button>
          <Button onClick={onTogglePause} variant="outline" size="sm" className="gap-1">
            {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            {paused ? "Resume" : "Pause"}
          </Button>
          <Button onClick={onSkip} variant="outline" size="sm" className="gap-1">
            <SkipForward className="h-4 w-4" /> Skip
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={onReplace} variant="ghost" size="sm" className="gap-1">
            <RefreshCw className="h-3.5 w-3.5" /> Replace task
          </Button>
          <Button asChild variant="ghost" size="sm" className="gap-1">
            <Link to="/ai/nova" target="_blank">
              <MessageSquare className="h-3.5 w-3.5" /> Ask Raman
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function BreakScreen({ onResume }: { onResume: () => void }) {
  const tips = [
    { icon: Droplets, text: "Sip some water — hydration keeps focus sharp." },
    { icon: Eye, text: "Look 20 feet away for 20 seconds to relax your eyes." },
    { icon: Coffee, text: "Stand up, roll your shoulders, take three deep breaths." },
  ];
  return (
    <div className="flex-1 flex flex-col items-center justify-center py-16 text-center space-y-6">
      <div className="h-16 w-16 rounded-2xl bg-primary/10 text-primary grid place-items-center">
        <Coffee className="h-7 w-7" />
      </div>
      <div>
        <h2 className="text-2xl font-bold">5-minute break</h2>
        <p className="text-sm text-muted-foreground mt-1">Short pauses consolidate what you just learned.</p>
      </div>
      <ul className="space-y-2 text-sm max-w-sm w-full">
        {tips.map((t, i) => (
          <li key={i} className="flex items-center gap-3 rounded-xl border bg-card/60 p-3 text-left">
            <t.icon className="h-4 w-4 text-primary shrink-0" />
            <span>{t.text}</span>
          </li>
        ))}
      </ul>
      <Button onClick={onResume} size="lg" className="gap-2"><Play className="h-4 w-4" /> Back to mission</Button>
    </div>
  );
}

function CompletionSummary({ sess }: { sess: ReturnType<typeof useMissionSession> }) {
  const st = sess.state!;
  const minutes = useMemo(() => Math.round(((st.finishedAt ?? Date.now()) - st.startedAt) / 60000), [st]);
  const completed = st.tasks.filter((t) => st.completedIds.includes(t.id));
  const skipped = st.tasks.filter((t) => st.skippedIds.includes(t.id));

  return (
    <div className="flex-1 flex flex-col justify-center py-10 space-y-6 text-center">
      <div className="mx-auto h-14 w-14 rounded-2xl bg-primary text-primary-foreground grid place-items-center">
        <Check className="h-6 w-6" />
      </div>
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold">Mission complete 🎉</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {minutes} min focused · {completed.length} tasks done{skipped.length ? ` · ${skipped.length} skipped` : ""}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2 max-w-md w-full mx-auto">
        <Stat label="Studied" value={`${minutes}m`} />
        <Stat label="Done" value={String(completed.length)} />
        <Stat label="Skipped" value={String(skipped.length)} />
      </div>
      <ul className="space-y-1 text-left max-w-md mx-auto w-full">
        {completed.map((t) => (
          <li key={t.id} className="flex items-center gap-2 text-sm text-muted-foreground">
            <Check className="h-3.5 w-3.5 text-primary" />
            <span className="truncate">{t.title}</span>
          </li>
        ))}
      </ul>
      <div className="flex gap-2 justify-center">
        <Button onClick={sess.abandon} size="lg">Back to dashboard</Button>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border bg-card/60 p-3">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold tabular-nums mt-0.5">{value}</div>
    </div>
  );
}

function ReplacePicker({
  currentId, options, onPick, onClose,
}: {
  currentId: string;
  options: MissionTask[];
  onPick: (t: MissionTask) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[110] bg-background/80 backdrop-blur grid place-items-center p-4" onClick={onClose}>
      <div className="max-w-lg w-full rounded-2xl border bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold">Replace with an equally valuable task</h3>
          <Button onClick={onClose} variant="ghost" size="sm"><X className="h-4 w-4" /></Button>
        </div>
        {options.length === 0 ? (
          <p className="text-sm text-muted-foreground">No alternative recommendations right now.</p>
        ) : (
          <ul className="space-y-2">
            {options.map((t) => (
              <li key={t.id + currentId}>
                <button
                  onClick={() => onPick(t)}
                  className="w-full text-left rounded-xl border p-3 hover:border-primary/60 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium truncate">{t.title}</span>
                    <Badge variant="outline" className="shrink-0"><Clock className="h-3 w-3 mr-1" />{t.minutes}m</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 leading-snug">{t.reason}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
