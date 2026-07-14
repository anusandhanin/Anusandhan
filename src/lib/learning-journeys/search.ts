/**
 * Journey Search — map natural-language intents to a JourneyGoal so
 * Search / Raman / Notifications can generate a journey instead of
 * launching an isolated capability.
 */

import type { JourneyGoal } from "./types";

export interface JourneyIntentMatch {
  goal: JourneyGoal;
  minutesAvailable?: number;
  confidence: number;
  reason: string;
}

const RULES: Array<{ re: RegExp; goal: JourneyGoal; minutes?: number; reason: string }> = [
  { re: /\b(\d{1,3})\s*(min|minute|minutes|mins)\b/i, goal: "quick-revision", reason: "You gave a duration." },
  { re: /\btired|exhaust|drain|low energy\b/i, goal: "quick-revision", minutes: 15, reason: "You're tired — keeping it light." },
  { re: /\brevis(e|ion)|refresh|recap\b/i, goal: "quick-revision", reason: "You asked for revision." },
  { re: /\bexam|prepare me|sprint|final week|countdown\b/i, goal: "exam-sprint", reason: "Exam-focused intent." },
  { re: /\brecover|mistakes?|missed|wrong\b/i, goal: "recovery", reason: "Recovery from mistakes." },
  { re: /\bmaster|deep|understand deeply\b/i, goal: "concept-mastery", reason: "Mastery intent." },
  { re: /\bconfidence|easy|warm up|warmup\b/i, goal: "confidence-builder", reason: "Confidence-building intent." },
  { re: /\bdeep study|long session|serious study\b/i, goal: "deep-study", reason: "Long-form study intent." },
];

export function matchJourneyIntent(query: string): JourneyIntentMatch | null {
  const q = query.trim();
  if (!q) return null;

  let minutes: number | undefined;
  const min = q.match(/(\d{1,3})\s*(min|minute|minutes|mins)\b/i);
  if (min) minutes = Math.max(5, Math.min(240, parseInt(min[1], 10)));

  for (const r of RULES) {
    if (r.re.test(q)) {
      return {
        goal: r.goal,
        minutesAvailable: minutes ?? r.minutes,
        confidence: 0.7,
        reason: r.reason,
      };
    }
  }
  if (minutes) return { goal: "quick-revision", minutesAvailable: minutes, confidence: 0.5, reason: "Duration-based fit." };
  return null;
}
