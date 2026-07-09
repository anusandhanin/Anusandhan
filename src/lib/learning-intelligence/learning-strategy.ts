/**
 * Learning Strategy — the coherent daily plan surface.
 *
 * Blends recommendations + insights into a "today's focus" package the
 * Classroom's Learning Intelligence panel renders. Adapts intensity to
 * the student's preferences and exam countdown.
 */

import type { LearningSignals } from "./learning-signals";
import type { LearningProfile } from "./learning-profile";
import { recommendNextActions, type NextAction } from "./learning-recommendations";
import { generateInsights, type LearningInsight } from "./learning-insights";

export type StudyMomentum = "low" | "steady" | "high" | "peak";

export type DailyStrategy = {
  user_id: string;
  correlation_id: string;
  generated_at: string;
  todays_focus: string;
  momentum: StudyMomentum;
  target_minutes: number;
  top_priorities: NextAction[];
  weak_concepts: string[];
  recent_improvements: LearningInsight[];
  insights: LearningInsight[];
};

function classifyMomentum(p: LearningProfile): StudyMomentum {
  const m = 0.5 * p.consistency + 0.3 * p.retention + 0.2 * p.confidence;
  if (m < 0.3) return "low";
  if (m < 0.55) return "steady";
  if (m < 0.8) return "high";
  return "peak";
}

function todaysFocus(actions: NextAction[]): string {
  return actions[0]?.title ?? "Warm up with a short reading session.";
}

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function buildDailyStrategy(input: {
  signals: LearningSignals;
  profile: LearningProfile;
  correlation_id?: string;
  action_limit?: number;
}): DailyStrategy {
  const actions = recommendNextActions(input.signals, input.profile, input.action_limit ?? 5);
  const insights = generateInsights(input.signals, input.profile);
  const improvements = insights.filter((i) => i.kind === "improvement" || i.kind === "streak");
  const strategy: DailyStrategy = {
    user_id: input.profile.user_id,
    correlation_id: input.correlation_id ?? genId("cor"),
    generated_at: new Date().toISOString(),
    todays_focus: todaysFocus(actions),
    momentum: classifyMomentum(input.profile),
    target_minutes: input.profile.preferences.daily_workload_min,
    top_priorities: actions,
    weak_concepts: input.profile.weak_concepts.slice(0, 5),
    recent_improvements: improvements,
    insights,
  };
  return strategy;
}
