/**
 * Persona snapshot — the read model consumed by the Intelligence Engine,
 * planner, Raman, reader and every capability that wants gentle
 * personalization. Returns confidence-weighted recommendations, never
 * hard labels.
 */

import { getPersona, isPersonaDisabled } from "./memory";
import type {
  PersonaTraits, DifficultyPref, ExplanationDepth, PracticeOrder, StudyRhythm,
} from "./traits";

export interface PersonaSnapshot {
  user_id: string;
  disabled: boolean;
  traits: PersonaTraits;
  recommended: {
    sessionMinutes: number;
    difficulty: DifficultyPref;
    explanationDepth: ExplanationDepth;
    practiceOrder: PracticeOrder;
    rhythm: StudyRhythm;
    timeOfDay: "morning" | "afternoon" | "evening" | "night" | "unknown";
    surfaceReading: boolean;
    surfacePractice: boolean;
    surfaceRevision: boolean;
    surfaceMock: boolean;
    reinforcementBoost: number;   // 0..1
    hintProactivity: number;      // 0..1
  };
  reasoning: string[];
}

const DEFAULTS = {
  sessionMinutes: 25,
  difficulty: "balanced" as DifficultyPref,
  explanationDepth: "balanced" as ExplanationDepth,
  practiceOrder: "mixed" as PracticeOrder,
};

export function getPersonaSnapshot(user_id: string): PersonaSnapshot {
  const disabled = isPersonaDisabled(user_id);
  const { traits } = getPersona(user_id);
  const reasoning: string[] = [];

  const sessionTrait = traits.preferred_session_length;
  const sessionMinutes = disabled || sessionTrait.confidence < 0.15
    ? DEFAULTS.sessionMinutes
    : Math.max(10, Math.min(120, Math.round(sessionTrait.value / 5) * 5));
  if (!disabled && sessionTrait.confidence >= 0.15) {
    reasoning.push(`Session length preference ≈ ${sessionMinutes}m (confidence ${(sessionTrait.confidence * 100).toFixed(0)}%).`);
  }

  const difficulty = disabled || traits.preferred_difficulty.confidence < 0.2
    ? DEFAULTS.difficulty
    : traits.preferred_difficulty.value;

  const depth = disabled || traits.explanation_depth_preference.confidence < 0.2
    ? DEFAULTS.explanationDepth
    : traits.explanation_depth_preference.value;

  const practiceOrder = disabled || traits.practice_preference.confidence < 0.2
    ? DEFAULTS.practiceOrder
    : traits.practice_preference.value;

  const readingWeight = traits.reading_preference.value * traits.reading_preference.confidence;
  const reviewWeight = traits.review_preference.value * traits.review_preference.confidence;
  const surfaceReading = !disabled && readingWeight > 0.35;
  const surfaceRevision = !disabled && reviewWeight > 0.35;
  const surfacePractice = !disabled && practiceOrder === "practice-first";
  const surfaceMock = !disabled && traits.assessment_readiness.value >= 0.6 &&
    traits.assessment_readiness.confidence >= 0.2;

  const calibration = traits.confidence_calibration.value;
  if (!disabled && Math.abs(calibration) > 0.15 && traits.confidence_calibration.confidence > 0.2) {
    reasoning.push(calibration > 0
      ? "Perceived confidence tends to exceed accuracy — bias toward assessment."
      : "Perceived confidence tends to trail accuracy — bias toward confidence-building practice.");
  }

  const reinforcementBoost = disabled ? 0 : Math.min(1, traits.concept_reinforcement_need.value);
  const hintProactivity = disabled ? 0 : traits.hint_usage.value;

  if (!disabled && traits.study_rhythm.confidence > 0.2) {
    reasoning.push(`Study rhythm looks ${traits.study_rhythm.value}.`);
  }

  return {
    user_id,
    disabled,
    traits,
    recommended: {
      sessionMinutes,
      difficulty,
      explanationDepth: depth,
      practiceOrder,
      rhythm: disabled ? "unknown" : traits.study_rhythm.value,
      timeOfDay: disabled ? "unknown" : traits.time_of_day_productivity.value,
      surfaceReading,
      surfacePractice,
      surfaceRevision,
      surfaceMock,
      reinforcementBoost,
      hintProactivity,
    },
    reasoning,
  };
}

/** Lightweight helpers for capabilities that only need one hint. */
export function preferredSessionMinutes(user_id: string): number {
  return getPersonaSnapshot(user_id).recommended.sessionMinutes;
}

export function preferredDifficulty(user_id: string): DifficultyPref {
  return getPersonaSnapshot(user_id).recommended.difficulty;
}

export function preferredExplanationDepth(user_id: string): ExplanationDepth {
  return getPersonaSnapshot(user_id).recommended.explanationDepth;
}
