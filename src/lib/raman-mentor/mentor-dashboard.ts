/**
 * Raman Mentor — dashboard aggregator.
 * Pure composition of Learning Intelligence + Daily Strategy +
 * mentor coaching profile. Read-only. Never modifies the KG.
 */
import {
  buildDailyStrategy,
  generateInsights,
  recommendNextActions,
  type DailyStrategy,
  type LearningInsight,
  type NextAction,
  type StudyMomentum,
} from "@/lib/learning-intelligence";
import type { MentorProfile } from "./mentor-profile";
import type { MentorDailyPlan } from "./mentor-planner";

export interface MentorMotivation {
  tone: MentorProfile["coaching"]["motivation_tone"];
  message: string;
  celebrate?: string;
}

export interface BurnoutSignal {
  level: "none" | "mild" | "elevated" | "high";
  reasons: string[];
  suggestion: string;
}

export interface MentorDashboard {
  user_id: string;
  generated_at: string;

  today: {
    focus: string;
    target_minutes: number;
    momentum: StudyMomentum;
    plan: MentorDailyPlan | null;
  };

  progress: {
    streak_days: number;
    readiness: number;      // 0..1
    confidence: number;     // 0..1
    consistency: number;    // 0..1
    retention: number;      // 0..1
    countdown_days: number | null;
  };

  priorities: NextAction[];
  weak_concepts: string[];
  recent_improvements: string[];
  insights: LearningInsight[];

  motivation: MentorMotivation;
  burnout: BurnoutSignal;
  next_milestone: string;
  productivity_score: number; // 0..1
  balance_score: number;      // 0..1
  strategy: DailyStrategy;
}

function pickMotivation(profile: MentorProfile, streak: number, readiness: number): MentorMotivation {
  const tone = profile.coaching.motivation_tone;
  let message: string;
  if (readiness >= 0.75) message = "You are in the top gear — protect your consistency.";
  else if (readiness >= 0.5) message = "Steady climb. Ship one weak topic today.";
  else if (streak >= 3) message = "Streak intact — momentum is your compounding edge.";
  else message = "Small wins today. One focused block beats a scattered day.";
  const celebrate =
    streak === 7 ? "7-day streak" :
    streak === 30 ? "30-day streak" :
    streak === 90 ? "90-day streak" : undefined;
  return { tone, message, celebrate };
}

function detectBurnout(profile: MentorProfile, momentum: StudyMomentum): BurnoutSignal {
  const reasons: string[] = [];
  const habits = profile.learning;
  if (habits.consistency < 0.35) reasons.push("Consistency dropping");
  if (habits.retention < 0.4) reasons.push("Retention below baseline");
  if (momentum === "low") reasons.push("Study momentum is low");
  let level: BurnoutSignal["level"] = "none";
  if (reasons.length === 1) level = "mild";
  else if (reasons.length === 2) level = "elevated";
  else if (reasons.length >= 3) level = "high";
  const suggestion =
    level === "high"    ? "Take a recovery day; switch to light revision only." :
    level === "elevated"? "Shorten sessions to 25 min and add two breaks." :
    level === "mild"    ? "Protect one long block and skip low-value tasks." :
                          "Keep the current cadence.";
  return { level, reasons, suggestion };
}

function nextMilestone(streak: number): string {
  if (streak < 3)  return "Reach a 3-day streak";
  if (streak < 7)  return "Reach a 7-day streak";
  if (streak < 30) return "Reach a 30-day streak";
  if (streak < 90) return "Reach a 90-day streak";
  return "Hold the 90-day streak";
}

export interface BuildDashboardInput {
  profile: MentorProfile;
  plan: MentorDailyPlan | null;
  streak_days?: number;
  countdown_days?: number | null;
  recent_improvements?: string[];
}

export function buildDashboard(input: BuildDashboardInput): MentorDashboard {
  const { profile, plan } = input;
  const strategy = buildDailyStrategy({
    user_id: profile.user_id,
    profile: profile.learning,
    priorities: [],
    insights: [],
  });
  const priorities = recommendNextActions({
    user_id: profile.user_id,
    profile: profile.learning,
    priorities: [],
  });
  const insights = generateInsights({
    user_id: profile.user_id,
    profile: profile.learning,
    priorities: [],
  });

  const streak = input.streak_days ?? 0;
  const readiness = profile.learning.exam_readiness;
  const productivity = Math.min(1, (profile.learning.consistency * 0.5) + (readiness * 0.5));
  const balance = Math.min(1, 1 - Math.abs(0.5 - profile.learning.consistency));

  return {
    user_id: profile.user_id,
    generated_at: new Date().toISOString(),
    today: {
      focus: strategy.todays_focus,
      target_minutes: strategy.target_minutes,
      momentum: strategy.momentum,
      plan,
    },
    progress: {
      streak_days: streak,
      readiness,
      confidence: profile.learning.confidence,
      consistency: profile.learning.consistency,
      retention: profile.learning.retention,
      countdown_days: input.countdown_days ?? null,
    },
    priorities,
    weak_concepts: strategy.weak_concepts,
    recent_improvements: input.recent_improvements ?? strategy.recent_improvements,
    insights,
    motivation: pickMotivation(profile, streak, readiness),
    burnout: detectBurnout(profile, strategy.momentum),
    next_milestone: nextMilestone(streak),
    productivity_score: productivity,
    balance_score: balance,
    strategy,
  };
}
