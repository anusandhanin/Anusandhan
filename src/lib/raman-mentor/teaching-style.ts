// Raman Mentor — Adaptive Teaching Style.
//
// Picks the next explanation strategy for a concept based on how many
// prior attempts have failed. Progression:
//   text → diagram → analogy → step-by-step → exam strategy
// Also learns the student's preferred style from engagement signals.

import { loadProfile, reinforceStyle, topStyles } from "./knowledge-profile";
import type { ExplanationStyle } from "./knowledge-profile";
import { listSemantic } from "./semantic-memory";

export const STYLE_PROGRESSION: ExplanationStyle[] = [
  "detailed", "visual", "analogy", "step-by-step", "exam-focused",
];

export type TeachingAdvice = {
  style: ExplanationStyle;
  attempt: number;              // 0-based within this concept
  reason: string;               // human-readable rationale for the switch
  fallbackChain: ExplanationStyle[];
  lengthHint: "short" | "medium" | "long";
};

function failuresForConcept(concept?: string): number {
  if (!concept) return 0;
  return listSemantic({ concept, kind: "explanation-failed" }).length +
         listSemantic({ concept, kind: "misconception" }).length;
}

export function nextTeachingStyle(concept?: string, hint?: ExplanationStyle): TeachingAdvice {
  const failures = failuresForConcept(concept);
  const attempt = Math.min(failures, STYLE_PROGRESSION.length - 1);
  const progression = STYLE_PROGRESSION[attempt];
  // Blend with student's preferred styles — if the student loves analogies,
  // bias the first attempt toward analogy.
  const preferred = topStyles(2);
  const style = hint ?? (attempt === 0 && preferred[0] ? preferred[0] : progression);
  const reason =
    failures === 0 ? `First pass — matching your usual style (${style}).` :
    failures === 1 ? `Previous explanation didn't fully land. Switching to ${style}.` :
    failures === 2 ? `Two attempts unclear. Trying ${style} for a fresh angle.` :
    `Multiple attempts on this concept. Escalating to ${style} to break through.`;
  const length = loadProfile().style.preferredLength;
  return {
    style,
    attempt: failures,
    reason,
    fallbackChain: STYLE_PROGRESSION.slice(attempt + 1),
    lengthHint: length,
  };
}

/**
 * Learn the student's preferences from an engagement signal.
 * `engagement > 0` reinforces the style, `< 0` weakens it.
 */
export function learnFromEngagement(style: ExplanationStyle, engagement: number) {
  reinforceStyle(style, Math.max(-2, Math.min(2, engagement)));
}

/** System-prompt fragment describing how Raman should teach this student. */
export function styleDirective(concept?: string): string {
  const advice = nextTeachingStyle(concept);
  const parts: string[] = [];
  parts.push(`Explanation style: ${advice.style}.`);
  parts.push(`Preferred length: ${advice.lengthHint}.`);
  if (advice.attempt >= 1) parts.push(`This is attempt ${advice.attempt + 1} for this concept — vary the approach.`);
  if (advice.style === "visual") parts.push("Use a labelled diagram or mind-map style structure.");
  if (advice.style === "analogy") parts.push("Lead with a concrete real-world analogy before the formal definition.");
  if (advice.style === "step-by-step") parts.push("Break the reasoning into numbered steps.");
  if (advice.style === "exam-focused") parts.push("Frame around exam patterns, common traps, and how to score.");
  return parts.join(" ");
}
