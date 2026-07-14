/**
 * Journey Explanations — human-readable rationale for a JourneyInstance.
 * Never invents data; formats fields already captured by the generator.
 */

import type { JourneyInstance } from "./types";

export interface JourneyExplanation {
  headline: string;
  minutes: number;
  bullets: string[];
  nextStep?: { title: string; minutes: number };
}

export function explainJourney(j: JourneyInstance): JourneyExplanation {
  const upcoming = j.steps
    .map((s, i) => ({ s, p: j.progress[i] }))
    .find(({ p }) => p?.status === "pending" || p?.status === "active");

  return {
    headline: `${j.title} • ${j.totalEstimatedMinutes} min`,
    minutes: j.totalEstimatedMinutes,
    bullets: j.reasons.slice(0, 6),
    nextStep: upcoming
      ? { title: upcoming.s.title, minutes: upcoming.s.estimatedMinutes }
      : undefined,
  };
}
