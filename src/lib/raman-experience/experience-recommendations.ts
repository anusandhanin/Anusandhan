/**
 * Experience Recommendations — proactive Raman suggestions.
 *
 * Read-only consumer of the unified ExperienceContext. Never touches
 * the KG. Additive on top of Learning Intelligence's `nextActions`.
 */

import type { ExperienceContext } from "./experience-context";
import type { ExperienceAction } from "./experience-actions";

export type ProactiveRecommendation = ExperienceAction & { reason: string };

export function proactiveRecommendations(
  context: ExperienceContext, limit = 5,
): ProactiveRecommendation[] {
  const recs: ProactiveRecommendation[] = [];
  const learning = context.learning ?? {};
  const weakCount = context.weak_concepts?.length ?? 0;
  const forgottenCount = context.forgotten_concepts?.length ?? 0;
  const readiness = learning.exam_readiness ?? 0.5;

  if (context.daily_mission?.focus) {
    recs.push({
      kind: "start-session", capability: "study-session",
      label: `Start today's mission: ${context.daily_mission.focus}`,
      priority: 0.9, reason: "daily mission set for today",
    });
  }
  if (context.reader?.quote) {
    recs.push({
      kind: "open-note", capability: "notes",
      label: "Capture what you're reading",
      priority: 0.7, reason: "active reader selection",
    });
  }
  if (forgottenCount > 0) {
    recs.push({
      kind: "open-revision", capability: "revision",
      label: `Revise ${forgottenCount} slipping concept(s)`,
      priority: 0.8, reason: "concepts trending toward forgotten",
    });
  }
  if (weakCount > 0) {
    recs.push({
      kind: "open-practice", capability: "practice",
      label: `Practice ${weakCount} weak topic(s)`,
      priority: 0.75, reason: "weak topics flagged",
    });
  }
  if (readiness < 0.5) {
    recs.push({
      kind: "open-plan", capability: "daily-mission",
      label: "Tighten your plan",
      priority: 0.65, reason: "exam readiness below 50%",
    });
  }
  if ((context.history?.revision_streak_days ?? 0) === 0) {
    recs.push({
      kind: "open-flashcards", capability: "flashcards",
      label: "Quick flashcard warmup",
      priority: 0.6, reason: "no revision streak today",
    });
  }
  if (learning.momentum === "peak") {
    recs.push({
      kind: "take-break", label: "Take a short break",
      priority: 0.4, reason: "momentum high — protect focus",
    });
  }

  return recs.sort((a, b) => b.priority - a.priority).slice(0, limit);
}
