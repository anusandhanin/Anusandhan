/**
 * Raman Mentor — Coordinator / Orchestrator (Slice M7).
 * End-to-end mentor cycle: profile → weak topics → interventions →
 * readiness → burnout → motivation → unified calendar. Pure orchestration
 * over the existing engines. No KG writes.
 */
import type { LearningSignals, LearningPreferences } from "@/lib/learning-intelligence";
import type { GenerateMissionArgs } from "@/lib/daily-mission";
import { buildMentorProfile, type MentorProfile, type CoachingPreferences } from "./mentor-profile";
import { generateDailyPlan, type MentorDailyPlan } from "./mentor-planner";
import { rankWeakTopics, type WeakTopicScore } from "./weak-topic-engine";
import { buildInterventions, type InterventionPlaybook } from "./intervention-engine";
import { predictReadiness, type ReadinessProjection } from "./readiness-predictor";
import { detectBurnout, type BurnoutReport, type BurnoutInput } from "./burnout-detector";
import { buildMotivation, type MotivationMessage } from "./motivation-engine";
import { evaluateAccountability, type AccountabilityReport, type GoalRecord } from "./accountability";
import { buildUnifiedCalendar, type UnifiedCalendar } from "./unified-calendar";
import { publishMentorEvent } from "./mentor-events";

export interface MentorCycleInput {
  user_id: string;
  signals: LearningSignals;
  previous_signals?: LearningSignals;
  preferences: LearningPreferences;
  coaching?: Partial<CoachingPreferences>;
  mission_args: GenerateMissionArgs;
  weightage?: Record<string, number>;
  dependencies?: Record<string, number>;
  burnout_input?: Omit<BurnoutInput, "user_id" | "current" | "previous">;
  goals?: GoalRecord[];
  mock_history?: number[];
  syllabus_size?: number;
  intervention_limit?: number;
  date?: Date;
  streak_days?: number;
  chapters_completed?: number;
  mocks_attempted?: number;
  flashcards_reviewed?: number;
  syllabus_completed?: boolean;
}

export interface MentorCycleResult {
  profile: MentorProfile;
  plan: MentorDailyPlan;
  weak_topics: WeakTopicScore[];
  interventions: InterventionPlaybook[];
  readiness: ReadinessProjection;
  burnout: BurnoutReport;
  motivation: MotivationMessage;
  accountability: AccountabilityReport | null;
  calendar: UnifiedCalendar;
  generated_at: string;
}

export async function runMentorCycle(input: MentorCycleInput): Promise<MentorCycleResult> {
  const profile = buildMentorProfile({
    user_id: input.user_id,
    signals: input.signals,
    preferences: input.preferences,
    coaching: input.coaching,
  });

  const plan = await generateDailyPlan({ profile, args: input.mission_args });

  const weak_topics = rankWeakTopics({
    signals: input.signals,
    profile: profile.learning,
    weightage: input.weightage,
    dependencies: input.dependencies,
  });

  const interventions = buildInterventions(weak_topics, {
    user_id: input.user_id,
    limit: input.intervention_limit ?? 3,
  });

  const readiness = predictReadiness({
    user_id: input.user_id,
    signals: input.signals,
    profile: profile.learning,
    syllabus_size: input.syllabus_size,
    mock_history: input.mock_history,
  });

  const burnout = detectBurnout({
    user_id: input.user_id,
    current: input.signals,
    previous: input.previous_signals,
    ...(input.burnout_input ?? {}),
  });

  const motivation = buildMotivation({
    user_id: input.user_id,
    tone: profile.coaching.motivation_tone,
    streak_days: input.streak_days ?? 0,
    readiness: readiness.score,
    chapters_completed: input.chapters_completed,
    mocks_attempted: input.mocks_attempted,
    flashcards_reviewed: input.flashcards_reviewed,
    syllabus_completed: input.syllabus_completed,
  });

  const accountability = input.goals && input.goals.length
    ? evaluateAccountability({ user_id: input.user_id, goals: input.goals })
    : null;

  const calendar = buildUnifiedCalendar({
    profile,
    plan,
    weak_topics,
    interventions,
    burnout,
    date: input.date,
  });

  publishMentorEvent({
    user_id: input.user_id,
    name: "mentor.profile.updated",
    payload: {
      scope: "cycle",
      readiness: readiness.score,
      burnout: burnout.level,
      interventions: interventions.length,
      calendar_blocks: calendar.blocks.length,
    },
  });

  return {
    profile, plan, weak_topics, interventions,
    readiness, burnout, motivation, accountability, calendar,
    generated_at: new Date().toISOString(),
  };
}
