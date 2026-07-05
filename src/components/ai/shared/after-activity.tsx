// AfterActivity — the single dominant "what to do next" affordance shown at
// the end of any completed learning activity (lesson, notes, quiz, deck).
// Wraps RamanNextStep, chooses the flow via `pickNextAfter`, and logs the
// completion into the continuity ledger so the timeline stays in sync.

import { useEffect } from "react";
import { RamanNextStep } from "@/components/ai/shared/raman-next-step";
import {
  logActivity,
  pickNextAfter,
  useLearningContext,
  type ActivityEntry,
  type ActivityKind,
} from "@/lib/learning-continuity";

export type AfterActivityProps = {
  /** The activity the student just finished. */
  kind: ActivityKind;
  /** Human title for the timeline entry, e.g. "Newton's First Law". */
  title: string;
  /** Optional extra context to persist for the next surface. */
  context?: ActivityEntry["context"];
  /** Optional metric to record on the timeline (accuracy, confidence, …). */
  score?: number;
  /** Milliseconds spent, when known. */
  durationMs?: number;
  /** Log the completion once on mount. Defaults to true. */
  autoLog?: boolean;
  /** Optional footer note above the CTA. */
  hint?: string;
};

/**
 * Drop this at the bottom of any completion screen. It logs the activity
 * to the continuity ledger and renders the single dominant next step plus
 * up to two quiet alternatives.
 */
export function AfterActivity({
  kind,
  title,
  context,
  score,
  durationMs,
  autoLog = true,
  hint = "Recommended next step",
}: AfterActivityProps) {
  const running = useLearningContext();

  useEffect(() => {
    if (!autoLog) return;
    logActivity({ kind, title, context, score, durationMs });
    // Log once per mount; the completion event is not re-run on prop churn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { dominant, alternatives } = pickNextAfter(kind, {
    ...running,
    ...(context ?? {}),
  });

  return (
    <RamanNextStep
      hint={hint}
      action={{
        label: dominant.label,
        reason: dominant.reason,
        icon: dominant.icon,
        to: dominant.to,
      }}
      alternatives={alternatives.map((a) => ({ label: a.label, to: a.to }))}
    />
  );
}
