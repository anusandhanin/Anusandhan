/**
 * Mind Maps V3 — Focused Revision Session.
 *
 * Combines: duration picker → queue player → completion celebration.
 * Owns its own timer; delegates queue construction and per-item study
 * to the parent (via `onOpenNode`) so the map canvas stays authoritative.
 */
import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Timer, Play, Pause, Check, RotateCcw, Sparkles, ArrowRight } from "lucide-react";
import {
  startSession, pause, resume, tick, markCompleted, markRework, current, progressPercent, timeRemaining,
  type SessionState,
} from "@/lib/mind-maps/v3/session";
import type { QueueItem } from "@/lib/mind-maps/v3/revision-queue";
import { totalMinutes } from "@/lib/mind-maps/v3/revision-queue";

export type Minutes = 10 | 20 | 30;

const REASON_TONE: Record<QueueItem["reason"], string> = {
  forgotten:    "bg-rose-50 text-rose-800 border-rose-200",
  weak:         "bg-amber-50 text-amber-900 border-amber-200",
  "high-pyq":   "bg-sky-50 text-sky-800 border-sky-200",
  "review-due": "bg-emerald-50 text-emerald-800 border-emerald-200",
  prerequisite: "bg-muted text-muted-foreground border-border/60",
  unseen:       "bg-card text-foreground border-border/60",
};

export interface FocusedRevisionSessionProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called with the chosen duration so the parent can build the queue
   *  from the live mastery map. */
  buildQueue: (minutes: Minutes) => QueueItem[];
  onOpenNode?: (nodeId: string) => void;
}

export function FocusedRevisionSession({
  open, onOpenChange, buildQueue, onOpenNode,
}: FocusedRevisionSessionProps) {
  const reduce = useReducedMotion();
  const [session, setSession] = React.useState<SessionState | null>(null);

  const start = (mins: Minutes) => {
    const queue = buildQueue(mins);
    setSession(startSession(queue, mins));
  };

  // 1-second tick while running.
  React.useEffect(() => {
    if (!session || session.status !== "running") return;
    const id = setInterval(() => setSession((s) => (s ? tick(s, 1) : s)), 1000);
    return () => clearInterval(id);
  }, [session]);

  const cur = session ? current(session) : null;
  const done = session?.status === "done";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md flex flex-col p-0 bg-[hsl(45_50%_98%)]">
        <SheetHeader className="px-6 pt-6 pb-3 border-b border-border/60">
          <SheetTitle className="flex items-center gap-2 text-lg">
            <Timer className="h-4 w-4" aria-hidden />
            Focused revision
          </SheetTitle>
          <SheetDescription>
            Study only the branches that need you. Mastered ones stay out of your way.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {!session && (
            <div className="space-y-3">
              <p className="text-sm text-foreground/80">Pick a duration:</p>
              <div className="grid grid-cols-3 gap-2">
                {([10, 20, 30] as const).map((m) => (
                  <Button key={m} variant="outline" onClick={() => start(m)} className="h-16 flex-col gap-0.5">
                    <span className="text-lg font-bold">{m}</span>
                    <span className="text-[11px] text-muted-foreground">minutes</span>
                  </Button>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">
                The system picks weak and forgotten branches first, then high-PYQ topics, then prerequisites.
              </p>
            </div>
          )}

          {session && !done && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="tabular-nums font-semibold">
                  {formatTime(timeRemaining(session))}
                </span>
                <span className="text-muted-foreground">
                  {session.cursor + 1} of {session.queue.length}
                </span>
              </div>
              <Progress
                value={progressPercent(session)}
                aria-label={`Session ${progressPercent(session)}% complete`}
                className="h-2"
              />

              {cur ? (
                <motion.article
                  key={cur.nodeId}
                  initial={reduce ? { opacity: 1 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
                  className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm"
                >
                  {cur.path.length > 0 && (
                    <p className="text-[11px] text-muted-foreground truncate mb-1">
                      {cur.path.join(" › ")}
                    </p>
                  )}
                  <h2 className="text-lg font-semibold leading-tight">{cur.title}</h2>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge variant="outline" className={REASON_TONE[cur.reason]}>
                      {cur.reason.replace(/-/g, " ")}
                    </Badge>
                    <Badge variant="secondary" className="text-[10px]">
                      ~{Math.round(cur.estimateSec / 60)} min
                    </Badge>
                  </div>
                  <Separator className="my-3" />
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="default"
                      onClick={() => setSession((s) => (s ? markCompleted(s, cur.nodeId) : s))}
                      className="gap-1.5"
                    >
                      <Check className="h-4 w-4" aria-hidden /> Got it
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setSession((s) => (s ? markRework(s, cur.nodeId) : s))}
                      className="gap-1.5"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden /> Still weak
                    </Button>
                    {onOpenNode && (
                      <Button
                        variant="secondary"
                        className="col-span-2 gap-1.5"
                        onClick={() => onOpenNode(cur.nodeId)}
                      >
                        <ArrowRight className="h-4 w-4" aria-hidden /> Open on map
                      </Button>
                    )}
                  </div>
                </motion.article>
              ) : (
                <p className="text-sm text-muted-foreground">Queue exhausted.</p>
              )}

              <div className="flex justify-end">
                {session.status === "running" ? (
                  <Button variant="ghost" size="sm" onClick={() => setSession((s) => (s ? pause(s) : s))} className="gap-1.5">
                    <Pause className="h-4 w-4" /> Pause
                  </Button>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => setSession((s) => (s ? resume(s) : s))} className="gap-1.5">
                    <Play className="h-4 w-4" /> Resume
                  </Button>
                )}
              </div>
            </div>
          )}

          {done && session && (
            <motion.div
              initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
              className="text-center py-6 space-y-3"
            >
              <div className="mx-auto h-14 w-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Sparkles className="h-6 w-6" aria-hidden />
              </div>
              <h2 className="text-lg font-semibold">Session complete</h2>
              <p className="text-sm text-muted-foreground">
                {session.completed.length} strong · {session.needsRework.length} to revisit
              </p>
              <p className="text-xs text-muted-foreground">
                Estimated {totalMinutes(session.queue)} minutes of study covered.
              </p>
              <Button onClick={() => setSession(null)} variant="outline" size="sm">
                Start another
              </Button>
            </motion.div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
