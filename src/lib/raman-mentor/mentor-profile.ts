/**
 * Raman Mentor — coaching profile.
 * Composes the Learning Intelligence LearningProfile with coaching
 * preferences (learning style, focus duration, motivation tone).
 * Pure. Never writes to the Knowledge Graph.
 */
import {
  buildProfile,
  type LearningProfile,
  type LearningSignals,
  type LearningPreferences,
} from "@/lib/learning-intelligence";

export type LearningStyle = LearningPreferences["style"];
export type MotivationTone = "gentle" | "balanced" | "intense";

export interface CoachingPreferences {
  learning_style: LearningStyle;
  focus_duration_min: number;
  preferred_hours: number[];
  motivation_tone: MotivationTone;
  daily_target_minutes: number;
}

export const defaultCoachingPreferences: CoachingPreferences = {
  learning_style: "example-heavy",
  focus_duration_min: 45,
  preferred_hours: [8, 9, 19, 20],
  motivation_tone: "balanced",
  daily_target_minutes: 180,
};

export interface MentorProfile {
  user_id: string;
  learning: LearningProfile;
  preferences: LearningPreferences;
  coaching: CoachingPreferences;
  updated_at: string;
}

export function buildMentorProfile(input: {
  user_id: string;
  signals: LearningSignals;
  preferences: LearningPreferences;
  coaching?: Partial<CoachingPreferences>;
}): MentorProfile {
  const base = buildProfile(input.signals);
  const learning: LearningProfile = {
    ...base,
    user_id: input.user_id,
    preferences: input.preferences,
  };
  return {
    user_id: input.user_id,
    learning,
    preferences: input.preferences,
    coaching: { ...defaultCoachingPreferences, ...(input.coaching ?? {}) },
    updated_at: new Date().toISOString(),
  };
}
