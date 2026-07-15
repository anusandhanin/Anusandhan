/**
 * SessionShell — universal wrapper. Choose Goal → phases → complete.
 * Renders in Focus Mode when a phase is active. Provides SessionContext
 * to descendants and mounts the inline Raman coach + resume snapshots.
 */
import { useEffect, useMemo, useState } from "react";
import { GoalPicker } from "./goal-picker";
import { FocusMode } from "./focus-mode";
import { LivingProgress, type MissionStep } from "./living-progress";
import { SessionComplete } from "./session-complete";
import { RamanCoachInline } from "./raman-coach-inline";
import { useSessionController } from "@/lib/session/session-controller";
import { SessionProvider } from "@/lib/session/session-context";
import { saveSnapshot, clearSnapshot } from "@/lib/session/session-persistence";
import { publish } from "@/lib/session/learning-bus";
import type { SessionGoal, NextAction } from "@/lib/session/types";
import { policyFor } from "@/lib/session/goals";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  scope: { kind: "chapter" | "topic" | "concept" | "pdf" | "mock"; label: string };
  defaultGoal?: SessionGoal;
  onNextAction?: (a: NextAction) => void;
  /**
   * Render prop for the active learning surface. Given the controller,
   * the surface (quiz, flashcard runner, PYQ, etc.) drives answers and
   * decides when to call `complete()`.
   */
  renderLearn: (ctrl: ReturnType<typeof useSessionController>) => React.ReactNode;
  totalQuestions?: number;
  className?: string;
}

export function SessionShell({ scope, defaultGoal, onNextAction, renderLearn, totalQuestions, className }: Props) {
  const ctrl = useSessionController();
  const [pickedGoal, setPickedGoal] = useState<SessionGoal | undefined>(defaultGoal);
  const started = !!ctrl.state;

  const steps: MissionStep[] = useMemo(() => {
    const answered = ctrl.state?.answers.length ?? 0;
    return [
      { label: "Warm-up", done: answered >= 1 },
      { label: "Practice", progress: totalQuestions ? { current: Math.min(answered, totalQuestions), total: totalQuestions } : undefined, done: totalQuestions ? answered >= totalQuestions : false },
      { label: "Review", done: !!ctrl.state?.completed },
      { label: "Reflect", done: !!ctrl.state?.completed },
    ];
  }, [ctrl.state, totalQuestions]);

  // Persist snapshot on every state change; clear on completion.
  useEffect(() => {
    if (!ctrl.state) return;
    if (ctrl.state.completed) {
      clearSnapshot();
      publish("session_completed", { id: ctrl.state.id, xp: ctrl.state.xp, answers: ctrl.state.answers.length });
      return;
    }
    saveSnapshot(ctrl.state, { scroll: typeof window !== "undefined" ? window.scrollY : 0 });
  }, [ctrl.state]);

  if (!started) {
    return (
      <div className={cn("space-y-4", className)}>
        <div className="rounded-2xl border bg-card p-5">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">Learning Session</div>
          <div className="mt-1 text-lg font-semibold">{scope.label}</div>
          <p className="text-sm text-muted-foreground mt-1">Choose your goal — Raman will shape the session around it.</p>
          <GoalPicker className="mt-4" value={pickedGoal} onChange={setPickedGoal} />
          {pickedGoal && (
            <div className="mt-4 flex items-center justify-between gap-3">
              <div className="text-sm text-muted-foreground">{policyFor(pickedGoal).encouragement}</div>
              <Button onClick={() => ctrl.start({ goal: pickedGoal!, scope })}>Begin</Button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (ctrl.state?.completed) {
    return (
      <div className={cn("space-y-4", className)}>
        <SessionComplete
          state={ctrl.state}
          nextAction={ctrl.derived?.nextAction ?? null}
          onNextAction={onNextAction}
        />
        <div className="flex justify-end">
          <Button variant="ghost" onClick={ctrl.reset}>Start another</Button>
        </div>
      </div>
    );
  }

  const answered = ctrl.state?.answers.length ?? 0;
  const pct = totalQuestions ? Math.round((answered / totalQuestions) * 100) : Math.min(95, answered * 6);

  return (
    <SessionProvider controller={ctrl}>
      <FocusMode
        title={scope.label}
        progressPct={pct}
        onExit={ctrl.reset}
      >
        <div className="space-y-4">
          <RamanCoachInline />
          <LivingProgress steps={steps} />
          {renderLearn(ctrl)}
        </div>
      </FocusMode>
    </SessionProvider>
  );
}
