/**
 * Persona observers — translate observed learning behaviour into trait
 * updates. Every observer reuses existing signals; no analytics pipeline
 * is duplicated. Observers are additive and safe to call from any
 * capability lifecycle hook.
 */

import { updateNumericTrait, updateCategoricalTrait } from "./memory";
import type { StudyRhythm, DifficultyPref, ExplanationDepth, PracticeOrder } from "./traits";

export interface SessionObservation {
  user_id: string;
  minutes: number;
  hourOfDay?: number;
  completed?: boolean;
  accuracy?: number;
  perceivedConfidence?: number;
  hintsUsed?: number;
  capability?: string;    // e.g. "notes" | "flashcards" | "mock" | "revision"
  weekday?: number;       // 0..6
  followedPlan?: boolean;
}

function bucketHour(h?: number): "morning" | "afternoon" | "evening" | "night" | "unknown" {
  if (typeof h !== "number") return "unknown";
  if (h < 5) return "night";
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  if (h < 22) return "evening";
  return "night";
}

function rhythmFor(o: SessionObservation): StudyRhythm {
  if (typeof o.weekday === "number" && (o.weekday === 0 || o.weekday === 6) && o.minutes >= 60) {
    return "weekend-intensive";
  }
  if (o.minutes >= 60) return "long-focused";
  if (o.minutes > 0 && o.minutes < 25) return "short-frequent";
  const tod = bucketHour(o.hourOfDay);
  if (tod === "morning") return "morning";
  if (tod === "evening" || tod === "night") return "evening";
  return "unknown";
}

export function observeSession(o: SessionObservation): void {
  if (o.minutes > 0) {
    updateNumericTrait(o.user_id, "preferred_session_length", o.minutes, 1);
  }
  updateCategoricalTrait(o.user_id, "time_of_day_productivity", bucketHour(o.hourOfDay));
  updateCategoricalTrait<StudyRhythm>(o.user_id, "study_rhythm", rhythmFor(o));

  if (typeof o.accuracy === "number" && typeof o.perceivedConfidence === "number") {
    // Positive → overconfident, negative → underconfident.
    updateNumericTrait(o.user_id, "confidence_calibration", o.perceivedConfidence - o.accuracy);
  }
  if (typeof o.hintsUsed === "number") {
    updateNumericTrait(o.user_id, "hint_usage", Math.min(1, o.hintsUsed / 5));
  }
  if (typeof o.followedPlan === "boolean") {
    updateNumericTrait(o.user_id, "planner_reliability", o.followedPlan ? 1 : 0);
  }
  if (o.capability === "revision") {
    updateNumericTrait(o.user_id, "review_preference", 1, 0.5);
    updateNumericTrait(o.user_id, "revision_consistency", o.completed ? 1 : 0.3);
  }
  if (o.capability === "notes" || o.capability === "reader") {
    updateNumericTrait(o.user_id, "reading_preference", 1, 0.5);
  }
}

export interface AssessmentObservation {
  user_id: string;
  accuracy: number;              // 0..1
  perceivedConfidence?: number;  // 0..1
  timeToRecoverMin?: number;     // minutes from mistake to retest success
  difficultyChosen?: DifficultyPref;
}

export function observeAssessment(o: AssessmentObservation): void {
  updateNumericTrait(o.user_id, "assessment_readiness", o.accuracy);
  if (typeof o.perceivedConfidence === "number") {
    updateNumericTrait(o.user_id, "confidence_calibration", o.perceivedConfidence - o.accuracy);
  }
  if (typeof o.timeToRecoverMin === "number" && o.timeToRecoverMin > 0) {
    const speed = Math.max(0, Math.min(1, 1 - o.timeToRecoverMin / 120));
    updateNumericTrait(o.user_id, "recovery_speed", speed);
  }
  if (o.difficultyChosen) {
    updateCategoricalTrait<DifficultyPref>(o.user_id, "preferred_difficulty", o.difficultyChosen);
  }
}

export interface PreferenceObservation {
  user_id: string;
  practiceOrder?: PracticeOrder;
  explanationDepth?: ExplanationDepth;
  reinforcementNeeded?: number;   // 0..1
  reflectionMade?: boolean;
  momentumScore?: number;         // 0..1
}

export function observePreferences(o: PreferenceObservation): void {
  if (o.practiceOrder) updateCategoricalTrait<PracticeOrder>(o.user_id, "practice_preference", o.practiceOrder);
  if (o.explanationDepth) updateCategoricalTrait<ExplanationDepth>(o.user_id, "explanation_depth_preference", o.explanationDepth);
  if (typeof o.reinforcementNeeded === "number") updateNumericTrait(o.user_id, "concept_reinforcement_need", o.reinforcementNeeded);
  if (typeof o.reflectionMade === "boolean") updateNumericTrait(o.user_id, "reflection_frequency", o.reflectionMade ? 1 : 0);
  if (typeof o.momentumScore === "number") updateNumericTrait(o.user_id, "momentum_stability", o.momentumScore);
}
