/**
 * RC8 — Mission Adaptation.
 *
 * Deterministic transform: given today's baseline mission plus current
 * learning signals, return an adapted mission. Reasons are exposed so
 * the UI can show "adjusted because…" transparently.
 *
 * Additive: does not replace the mission generator (`raman/dashboard/mission.ts`).
 * The generator produces the baseline; this layer nudges it based on
 * cross-feature state.
 */
import type { OrchestrationSignals } from "./types";

export interface BaselineMission {
  headline: string;
  rationale?: string;
  href: string;
  estimatedMinutes?: number;
}

export type AdaptationReason =
  | "revision-backlog"
  | "mock-review-pending"
  | "returning-after-break"
  | "short-window"
  | "long-window"
  | "streak-protect"
  | "weak-quiz";

export interface AdaptedMission extends BaselineMission {
  adaptations: AdaptationReason[];
}

export function adaptMission(
  baseline: BaselineMission,
  signals: OrchestrationSignals,
): AdaptedMission {
  const adaptations: AdaptationReason[] = [];
  let headline = baseline.headline;
  let rationale = baseline.rationale;
  let href = baseline.href;
  let estimatedMinutes = baseline.estimatedMinutes;

  // Fresh mock review beats fresh reading.
  if (signals.pendingMockReviewId) {
    adaptations.push("mock-review-pending");
    headline = "Review your last mock first";
    rationale = "Reviewing mistakes today locks in more than new material would.";
    href = `/mock/${signals.pendingMockReviewId}/review`;
  }
  // Meaningful revision backlog pre-empts new chapters.
  else if ((signals.revisionDueCount ?? 0) >= 5) {
    adaptations.push("revision-backlog");
    headline = `Clear ${signals.revisionDueCount} revision cards`;
    rationale = "A quick pass now prevents these from slipping.";
    href = "/revision";
  }
  else if (signals.weakQuizRetryId) {
    adaptations.push("weak-quiz");
    rationale = (rationale ? rationale + " " : "") + "Includes a retry on a weak quiz.";
  }

  // Time-of-session shaping.
  if (typeof signals.minutesAvailable === "number") {
    if (signals.minutesAvailable <= 15) {
      adaptations.push("short-window");
      estimatedMinutes = Math.min(estimatedMinutes ?? 15, signals.minutesAvailable);
      rationale = (rationale ? rationale + " " : "") + "Trimmed to fit your window.";
    } else if (signals.minutesAvailable >= 60) {
      adaptations.push("long-window");
      estimatedMinutes = Math.max(estimatedMinutes ?? 30, 45);
    }
  }

  // Returning-after-break tone.
  if ((signals.minutesSinceActive ?? 0) >= 60 * 24 * 3) {
    adaptations.push("returning-after-break");
    rationale = "Welcome back — start light and rebuild your rhythm.";
  }

  // Streak protection: gentle framing, never guilt.
  if ((signals.streakDays ?? 0) >= 3) {
    adaptations.push("streak-protect");
  }

  return { headline, rationale, href, estimatedMinutes, adaptations };
}
