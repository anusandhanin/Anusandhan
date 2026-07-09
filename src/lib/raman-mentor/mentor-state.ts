/**
 * Raman Mentor — in-memory state store.
 * Persistence adapter arrives in Slice M6.
 */
import {
  emptySignals,
  mergeSignals,
  type LearningSignals,
  type LearningPreferences,
  type LearningInsight,
} from "@/lib/learning-intelligence";
import {
  buildMentorProfile,
  defaultCoachingPreferences,
  type CoachingPreferences,
  type MentorProfile,
} from "./mentor-profile";
import { buildDashboard, type MentorDashboard } from "./mentor-dashboard";
import type { MentorDailyPlan } from "./mentor-planner";
import { publishMentorEvent } from "./mentor-events";

interface Slot {
  signals: LearningSignals;
  preferences: LearningPreferences;
  coaching: CoachingPreferences;
  profile: MentorProfile;
  plan: MentorDailyPlan | null;
  streak_days: number;
  countdown_days: number | null;
  recent_improvements: LearningInsight[];
}

const defaultPreferences: LearningPreferences = {
  explanation_depth: "standard",
  preferred_language: "en",
  style: "example-heavy",
  daily_workload_min: 60,
};

const store = new Map<string, Slot>();

function ensureSlot(user_id: string): Slot {
  let slot = store.get(user_id);
  if (!slot) {
    const signals = emptySignals(user_id);
    const profile = buildMentorProfile({
      user_id,
      signals,
      preferences: defaultPreferences,
      coaching: defaultCoachingPreferences,
    });
    slot = {
      signals,
      preferences: defaultPreferences,
      coaching: defaultCoachingPreferences,
      profile,
      plan: null,
      streak_days: 0,
      countdown_days: null,
      recent_improvements: [],
    };
    store.set(user_id, slot);
  }
  return slot;
}

export function ingestMentorSignals(input: {
  user_id: string;
  signals: Partial<LearningSignals>;
  preferences?: Partial<LearningPreferences>;
  coaching?: Partial<CoachingPreferences>;
  streak_days?: number;
  countdown_days?: number | null;
  recent_improvements?: LearningInsight[];
}): MentorProfile {
  const slot = ensureSlot(input.user_id);
  slot.signals = mergeSignals(slot.signals, input.signals);
  if (input.preferences) slot.preferences = { ...slot.preferences, ...input.preferences };
  if (input.coaching)    slot.coaching = { ...slot.coaching, ...input.coaching };
  if (typeof input.streak_days === "number") slot.streak_days = input.streak_days;
  if (input.countdown_days !== undefined)    slot.countdown_days = input.countdown_days;
  if (input.recent_improvements)             slot.recent_improvements = input.recent_improvements;

  slot.profile = buildMentorProfile({
    user_id: input.user_id,
    signals: slot.signals,
    preferences: slot.preferences,
    coaching: slot.coaching,
  });
  publishMentorEvent({
    user_id: input.user_id,
    name: "mentor.profile.updated",
    payload: { confidence: slot.profile.learning.confidence },
  });
  return slot.profile;
}

export function setMentorPlan(user_id: string, plan: MentorDailyPlan | null): void {
  const slot = ensureSlot(user_id);
  slot.plan = plan;
}

export function getMentorProfile(user_id: string): MentorProfile {
  return ensureSlot(user_id).profile;
}

export function getMentorSignals(user_id: string): LearningSignals {
  return ensureSlot(user_id).signals;
}

export function getMentorDashboard(user_id: string): MentorDashboard {
  const slot = ensureSlot(user_id);
  return buildDashboard({
    profile: slot.profile,
    signals: slot.signals,
    plan: slot.plan,
    streak_days: slot.streak_days,
    countdown_days: slot.countdown_days,
    recent_improvements: slot.recent_improvements,
  });
}

export function _resetMentorStateForTests(): void {
  store.clear();
}
