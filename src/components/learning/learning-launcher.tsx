/**
 * LearningLauncher — the single gateway into guided learning.
 *
 * Responsibilities
 *   1. Detect an in-flight snapshot for this scope and offer Resume.
 *   2. Otherwise open a session under the requested Profile.
 *   3. Hide all session mechanics from the calling surface — features
 *      only supply items + metadata.
 *
 * Everything else (goal picking, adaptive, coach, confidence,
 * explanations, completion, next-action, timeline, heatmap, bus,
 * snapshots) is owned by SessionShell / Session Controller.
 */
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SessionShell } from "@/components/session/session-shell";
import { ContinueWithRaman } from "@/components/session/continue-with-raman";
import { loadSnapshot, clearSnapshot, type ResumeSnapshot } from "@/lib/session/session-persistence";
import { getProfile, type SessionProfileName } from "@/lib/session/session-profiles";
import type { LearningItem } from "@/lib/session/learning-item";
import type { SessionGoal } from "@/lib/session/types";
import { Sparkles } from "lucide-react";

export type LaunchSource =
  | "quiz" | "flashcards" | "pyq" | "reader" | "chapter"
  | "mission" | "mock" | "revision" | "test-studio";

interface Props {
  source: LaunchSource;
  items: LearningItem[];
  scopeLabel: string;
  scopeKind?: "chapter" | "topic" | "concept" | "pdf" | "mock";
  chapterId?: string;
  examId?: string;
  profile?: SessionProfileName;
  mode?: "adaptive" | "linear";
  goal?: SessionGoal;
  label?: string;
  variant?: "default" | "outline" | "ghost" | "secondary";
}

const SOURCE_TO_PROFILE: Record<LaunchSource, SessionProfileName> = {
  quiz: "quiz",
  flashcards: "flashcards",
  pyq: "adaptive",
  reader: "reader",
  chapter: "adaptive",
  mission: "adaptive",
  mock: "exam",
  revision: "revision",
  "test-studio": "adaptive",
};

export function LearningLauncher({
  source, items, scopeLabel, scopeKind, chapterId, examId,
  profile, goal, label = "Start Learning Session", variant = "outline",
}: Props) {
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<ResumeSnapshot | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setSnapshot(loadSnapshot());
  }, []);

  const resolvedProfile = getProfile(profile ?? SOURCE_TO_PROFILE[source]);
  const resolvedGoal: SessionGoal = goal ?? resolvedProfile.defaultGoal;
  const kind: NonNullable<Props["scopeKind"]> =
    scopeKind ?? (source === "mock" ? "mock" : source === "reader" ? "pdf" : "chapter");

  // Resume banner surfaces if a snapshot exists for THIS scope.
  const canResume = !!snapshot && snapshot.state.scope.label === scopeLabel && !snapshot.state.completed;

  if (canResume && !open) {
    const total = items.length || snapshot!.state.answers.length;
    const done = snapshot!.state.answers.length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    return (
      <div className="space-y-2">
        <ContinueWithRaman
          chapter={snapshot!.state.scope.label}
          progressPct={pct}
          estMinutes={Math.max(3, Math.round((total - done) * 0.5))}
          onContinue={() => setOpen(true)}
        />
        <Button variant="ghost" size="sm" onClick={() => { clearSnapshot(); setSnapshot(null); setOpen(true); }}>
          Start fresh instead
        </Button>
      </div>
    );
  }

  if (!items.length) return null;

  return (
    <>
      <Button variant={variant} size="sm" onClick={() => setOpen(true)}
              data-analytics={`launcher:${source}${chapterId ? `:${chapterId}` : ""}${examId ? `:${examId}` : ""}`}>
        <Sparkles className="h-4 w-4 mr-1" aria-hidden />
        {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Learning Session — {scopeLabel}</DialogTitle>
          </DialogHeader>
          <SessionShell
            scope={{ kind, label: scopeLabel }}
            defaultGoal={resolvedGoal}
            totalQuestions={items.length}
            renderLearn={(ctrl) => (
              <div className="rounded-xl border bg-muted/40 p-4 text-sm text-muted-foreground">
                <div className="font-medium text-foreground">{resolvedProfile.name} profile · {items.length} items</div>
                <p className="mt-1">
                  {ctrl.state?.answers.length ?? 0} / {items.length} answered. Your existing {source} runner plugs in here —
                  call <code className="rounded bg-background px-1 py-0.5 text-[11px]">ctrl.recordAnswer(...)</code> per response
                  and <code className="rounded bg-background px-1 py-0.5 text-[11px]">ctrl.complete()</code> when done.
                </p>
              </div>
            )}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
