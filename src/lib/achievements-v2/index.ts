/**
 * Meaningful Achievements — declarative rule catalog (RC1).
 *
 * Rewards genuine learning outcomes rather than shallow interactions.
 * Rules are pure predicates over a compact `AchievementContext` so the
 * evaluator has no side effects and can run either client-side (for
 * instant toasts) or from a server function (for durable awards).
 */

export type AchievementCategory =
  | "mastery" | "consistency" | "focus" | "recovery" | "milestone";

export interface AchievementRule {
  code: string;                       // stable id, persisted with the award
  title: string;
  description: string;
  category: AchievementCategory;
  weight: number;                     // 1..5, informs celebration intensity
  predicate: (ctx: AchievementContext) => boolean;
}

export interface AchievementContext {
  subject_completion_ratio?: number;  // 0..1
  syllabus_completion_ratio?: number; // 0..1
  revision_streak_days?: number;
  deep_focus_minutes_today?: number;
  deep_focus_goal_minutes?: number;   // usually 60
  last_mock_delta?: number;           // + means improvement
  mastered_hard_concept_count?: number;
  recovered_weak_chapter_count?: number;
}

export const ACHIEVEMENT_RULES: readonly AchievementRule[] = [
  {
    code: "mastery.subject_complete", title: "Subject Mastered",
    description: "Completed every chapter of a subject.",
    category: "mastery", weight: 5,
    predicate: (c) => (c.subject_completion_ratio ?? 0) >= 1,
  },
  {
    code: "mastery.syllabus_complete", title: "Syllabus Finished",
    description: "Covered the entire exam syllabus at least once.",
    category: "milestone", weight: 5,
    predicate: (c) => (c.syllabus_completion_ratio ?? 0) >= 1,
  },
  {
    code: "consistency.revision_streak_14", title: "Two-Week Revision Streak",
    description: "Revised for 14 days in a row.",
    category: "consistency", weight: 3,
    predicate: (c) => (c.revision_streak_days ?? 0) >= 14,
  },
  {
    code: "focus.deep_goal_met", title: "Deep Focus Goal Met",
    description: "Hit today's Deep Focus target.",
    category: "focus", weight: 2,
    predicate: (c) => (c.deep_focus_minutes_today ?? 0) >= (c.deep_focus_goal_minutes ?? 60),
  },
  {
    code: "milestone.mock_improved", title: "Mock Score Improved",
    description: "Scored higher than your previous mock attempt.",
    category: "milestone", weight: 3,
    predicate: (c) => (c.last_mock_delta ?? 0) > 0,
  },
  {
    code: "mastery.hard_concept", title: "Difficult Concept Cracked",
    description: "Mastered a concept previously marked as difficult.",
    category: "mastery", weight: 4,
    predicate: (c) => (c.mastered_hard_concept_count ?? 0) >= 1,
  },
  {
    code: "recovery.weak_chapter", title: "Weak Chapter Recovered",
    description: "Turned a weak chapter into a strong one.",
    category: "recovery", weight: 4,
    predicate: (c) => (c.recovered_weak_chapter_count ?? 0) >= 1,
  },
];

export interface EarnedAchievement { code: string; earned_at: string; weight: number; }

export function evaluateAchievements(ctx: AchievementContext, alreadyEarned: readonly string[] = []): EarnedAchievement[] {
  const have = new Set(alreadyEarned);
  const now = new Date().toISOString();
  return ACHIEVEMENT_RULES
    .filter(r => !have.has(r.code) && r.predicate(ctx))
    .map(r => ({ code: r.code, earned_at: now, weight: r.weight }));
}
