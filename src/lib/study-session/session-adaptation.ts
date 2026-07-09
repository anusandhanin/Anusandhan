/**
 * Live Adaptation — mutates upcoming steps based on rolling performance.
 * Pure functions; consumed by `SessionState.record`.
 */

import type { StudyStep } from "./session-timeline";

export type AdaptationSignal = {
  accuracy?: number;             // 0..1 recent
  hint_usage?: number;            // 0..N recent
  reading_wpm?: number;
  reading_wpm_baseline?: number;
  mistakes?: number;
  fatigue?: number;               // 0..1
};

export type AdaptationDelta = {
  difficulty_shift: -1 | 0 | 1;
  length_shift_min: number;       // added to remaining budget
  extra_revision_min: number;
  reorder_weak_first: boolean;
  explanation_depth_shift: -1 | 0 | 1;
  reason: string[];
};

export function computeAdaptation(sig: AdaptationSignal): AdaptationDelta {
  const reason: string[] = [];
  let difficulty_shift: -1 | 0 | 1 = 0;
  let length_shift_min = 0;
  let extra_revision_min = 0;
  let reorder_weak_first = false;
  let explanation_depth_shift: -1 | 0 | 1 = 0;

  if ((sig.accuracy ?? 1) >= 0.85 && (sig.hint_usage ?? 0) <= 1) {
    difficulty_shift = 1;
    reason.push("high accuracy — increase difficulty");
  } else if ((sig.accuracy ?? 1) <= 0.4) {
    difficulty_shift = -1;
    extra_revision_min += 5;
    explanation_depth_shift = 1;
    reorder_weak_first = true;
    reason.push("low accuracy — reduce difficulty, add revision");
  }
  if ((sig.hint_usage ?? 0) >= 3) {
    explanation_depth_shift = 1;
    reason.push("heavy hint usage — deeper explanations");
  }
  if (sig.reading_wpm && sig.reading_wpm_baseline
    && sig.reading_wpm < sig.reading_wpm_baseline * 0.7) {
    length_shift_min -= 3;
    reason.push("reading fatigue — shorten session");
  }
  if ((sig.fatigue ?? 0) > 0.7) {
    length_shift_min -= 5;
    reason.push("fatigue high — trim upcoming work");
  }
  if ((sig.mistakes ?? 0) > 3) {
    reorder_weak_first = true;
    reason.push("mistake cluster — surface weak topics first");
  }

  return {
    difficulty_shift,
    length_shift_min,
    extra_revision_min,
    reorder_weak_first,
    explanation_depth_shift,
    reason,
  };
}

/** Apply a delta to the remaining step list (never mutates inputs). */
export function applyAdaptation(
  remaining: StudyStep[], delta: AdaptationDelta,
): StudyStep[] {
  if (!remaining.length) return remaining;
  let next = remaining.slice();

  if (delta.reorder_weak_first) {
    next.sort((a, b) => {
      const rank = (k: StudyStep["kind"]): number =>
        k === "revision" ? 0 : k === "practice" ? 1 : k === "ai_explanation" ? 2 : 3;
      return rank(a.kind) - rank(b.kind);
    });
  }
  if (delta.extra_revision_min > 0) {
    next = [
      { id: `rev_extra_${Math.random().toString(36).slice(2, 6)}`,
        kind: "revision", title: "Recovery Revision",
        objective: "Recover from recent mistakes",
        estimated_minutes: delta.extra_revision_min,
        metadata: { injected: true } },
      ...next,
    ];
  }
  if (delta.length_shift_min < 0) {
    let toTrim = -delta.length_shift_min;
    for (let i = next.length - 1; i >= 0 && toTrim > 0; i--) {
      const step = next[i];
      const trim = Math.min(step.estimated_minutes - 1, toTrim);
      if (trim > 0) { next[i] = { ...step, estimated_minutes: step.estimated_minutes - trim }; toTrim -= trim; }
    }
  }
  return next;
}
