/**
 * Mid-Session Adaptation — reshape an active journey based on live
 * signals (accuracy, energy, fatigue, time remaining). Pure functions
 * over a JourneyInstance; caller persists via engine.applyAdaptation().
 */

import type { JourneyInstance, JourneyStep, JourneyStepProgress } from "./types";

export interface AdaptationSignals {
  lastAccuracy?: number;
  lastScore?: number;
  fatigue?: "fresh" | "warm" | "tired" | "burnt";
  energy?: "low" | "medium" | "high";
  minutesRemaining?: number;
  interrupted?: boolean;
}

export interface AdaptationResult {
  changed: boolean;
  reasons: string[];
  updated: JourneyInstance;
}

function clone(j: JourneyInstance): JourneyInstance {
  return {
    ...j,
    steps: j.steps.map((s) => ({ ...s })),
    progress: j.progress.map((p) => ({ ...p })),
    adaptationsApplied: [...j.adaptationsApplied],
    reasons: [...j.reasons],
  };
}

function markSkipped(progress: JourneyStepProgress[], stepId: string): JourneyStepProgress[] {
  return progress.map((p) => (p.stepId === stepId ? { ...p, status: "skipped" } : p));
}

export function adaptJourney(
  journey: JourneyInstance,
  signals: AdaptationSignals,
): AdaptationResult {
  const reasons: string[] = [];
  const j = clone(journey);
  const idx = j.currentStepIndex;

  const pendingAfter = j.steps.slice(idx + 1);

  // Rule 1 — low accuracy: skip mock-like steps, inject recovery detour.
  if (typeof signals.lastAccuracy === "number" && signals.lastAccuracy < 0.5) {
    for (const s of pendingAfter) {
      if (s.adaptive?.skipIfAccuracyBelow != null && signals.lastAccuracy < s.adaptive.skipIfAccuracyBelow) {
        j.progress = markSkipped(j.progress, s.id);
        reasons.push(`Skipped ${s.title} (accuracy ${(signals.lastAccuracy * 100).toFixed(0)}%).`);
      }
    }
    const hasRecovery = pendingAfter.some((s) => s.capability === "mistake-book" || s.capability === "raman-tutor");
    if (!hasRecovery) {
      const detour: JourneyStep[] = [
        {
          id: `adapt_recovery_${Date.now().toString(36)}`,
          capability: "raman-tutor",
          intent: "mentor",
          title: "Clarify with Raman",
          estimatedMinutes: 8,
          payload: { capability: "raman-tutor", intent: "mentor" },
        },
        {
          id: `adapt_flash_${Date.now().toString(36)}`,
          capability: "flashcards",
          intent: "memorize",
          title: "Reinforce with flashcards",
          estimatedMinutes: 6,
          payload: { capability: "flashcards", intent: "memorize" },
        },
      ];
      j.steps.splice(idx + 1, 0, ...detour);
      for (const d of detour) j.progress.splice(idx + 1, 0, { stepId: d.id, status: "pending" });
      reasons.push("Inserted a recovery detour.");
    }
  }

  // Rule 2 — high accuracy: fast-forward, escalate difficulty.
  if (typeof signals.lastAccuracy === "number" && signals.lastAccuracy > 0.9) {
    for (const s of pendingAfter) {
      if (s.adaptive?.skipIfAccuracyAbove != null && signals.lastAccuracy > s.adaptive.skipIfAccuracyAbove) {
        j.progress = markSkipped(j.progress, s.id);
        reasons.push(`Skipped ${s.title} — already strong.`);
      }
      if (s.optional) {
        j.progress = markSkipped(j.progress, s.id);
      }
    }
  }

  // Rule 3 — fatigue / low energy: drop optional steps, trim durations.
  if (signals.fatigue === "burnt" || signals.energy === "low") {
    for (const s of pendingAfter) {
      if (s.optional || s.adaptive?.skipIfFatigued) {
        j.progress = markSkipped(j.progress, s.id);
        reasons.push(`Dropped ${s.title} (low energy).`);
      }
    }
    for (const s of j.steps.slice(idx + 1)) {
      s.estimatedMinutes = Math.max(3, Math.round(s.estimatedMinutes * 0.7));
    }
    if (pendingAfter.length) reasons.push("Shortened remaining steps.");
  }

  // Rule 4 — time budget: trim to fit.
  if (typeof signals.minutesRemaining === "number") {
    let remainingBudget = signals.minutesRemaining;
    for (let i = idx + 1; i < j.steps.length; i++) {
      const s = j.steps[i];
      const p = j.progress.find((x) => x.stepId === s.id);
      if (!p || p.status !== "pending") continue;
      if (remainingBudget <= 0) {
        j.progress = markSkipped(j.progress, s.id);
        reasons.push(`Deferred ${s.title} (out of time).`);
        continue;
      }
      if (s.estimatedMinutes > remainingBudget) {
        s.estimatedMinutes = Math.max(3, remainingBudget);
      }
      remainingBudget -= s.estimatedMinutes;
    }
  }

  if (reasons.length === 0) return { changed: false, reasons, updated: journey };

  j.adaptationsApplied.push(...reasons);
  j.totalEstimatedMinutes = j.steps.reduce((a, s) => {
    const p = j.progress.find((x) => x.stepId === s.id);
    return p?.status === "skipped" ? a : a + s.estimatedMinutes;
  }, 0);

  return { changed: true, reasons, updated: j };
}
