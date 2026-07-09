/**
 * Learning Profile — derived, persistent-ish view of the student.
 *
 * Built from a `LearningSignals` snapshot. Read-only consumer of the
 * upstream mastery / spaced-repetition / practice engines — never
 * recomputes mastery from raw events, only aggregates what those
 * engines already publish.
 */

import type { LearningSignals } from "./learning-signals";

export type ExplanationDepth = "brief" | "standard" | "deep";
export type PersonalizationStyle = "visual" | "textual" | "mixed" | "example-heavy" | "socratic";

export type LearningPreferences = {
  explanation_depth: ExplanationDepth;
  preferred_language: string;
  style: PersonalizationStyle;
  daily_workload_min: number;
};

export type LearningProfile = {
  user_id: string;
  updated_at: string;
  mastered_concepts: string[];
  weak_concepts: string[];
  forgotten_concepts: string[];
  confidence: number;         // 0..1
  exam_readiness: number;     // 0..1
  learning_velocity: number;  // q/min
  consistency: number;        // 0..1 (streak-driven)
  retention: number;          // 0..1
  preferences: LearningPreferences;
};

function clamp01(n: number): number { return Math.max(0, Math.min(1, n)); }

function derivePreferences(s: LearningSignals): LearningPreferences {
  const heavyAI = s.notes.ai_uses > 10 || s.notes.ai_notes_created > 3;
  const shortSessions = s.habits.session_length_min > 0 && s.habits.session_length_min < 20;
  return {
    explanation_depth: heavyAI ? "deep" : shortSessions ? "brief" : "standard",
    preferred_language: "en",
    style: s.reading.highlights_count > s.notes.notes_created ? "visual" : "textual",
    daily_workload_min: Math.max(15, Math.min(120, Math.round(s.habits.session_length_min || 30))),
  };
}

export function buildProfile(s: LearningSignals, prior?: LearningProfile): LearningProfile {
  const confidence = clamp01(
    0.4 * s.practice.accuracy +
    0.3 * s.flashcards.accuracy +
    0.3 * s.revision.retention_index,
  );
  const readiness = clamp01(
    0.35 * s.mocks.best_score +
    0.25 * confidence +
    0.2  * s.revision.retention_index +
    0.2  * clamp01(s.mastery.mastered_concepts.length /
      Math.max(1, s.mastery.mastered_concepts.length + s.mastery.weak_concepts.length + s.mastery.forgotten_concepts.length)),
  );
  const consistency = clamp01(Math.max(s.habits.streak_days, s.revision.streak_days, s.flashcards.streak_days) / 14);
  const retention = clamp01(0.6 * s.revision.retention_index + 0.4 * s.flashcards.accuracy);
  return {
    user_id: s.user_id,
    updated_at: new Date().toISOString(),
    mastered_concepts: s.mastery.mastered_concepts.slice(),
    weak_concepts: s.mastery.weak_concepts.slice(),
    forgotten_concepts: s.mastery.forgotten_concepts.slice(),
    confidence,
    exam_readiness: readiness,
    learning_velocity: s.habits.learning_velocity,
    consistency,
    retention,
    preferences: prior?.preferences ?? derivePreferences(s),
  };
}

export function updatePreferences(
  profile: LearningProfile, patch: Partial<LearningPreferences>,
): LearningProfile {
  return { ...profile, preferences: { ...profile.preferences, ...patch }, updated_at: new Date().toISOString() };
}
