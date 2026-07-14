/**
 * Persona traits — confidence-weighted, continuously updated estimates
 * of HOW a student learns. Never static labels. Every trait carries a
 * value, a confidence, an evidence count and a last-updated timestamp
 * so consumers know how much to trust it.
 */

export type TraitId =
  | "preferred_session_length"
  | "preferred_difficulty"
  | "confidence_calibration"
  | "revision_consistency"
  | "recovery_speed"
  | "momentum_stability"
  | "study_rhythm"
  | "time_of_day_productivity"
  | "concept_reinforcement_need"
  | "practice_preference"
  | "reading_preference"
  | "review_preference"
  | "planner_reliability"
  | "assessment_readiness"
  | "reflection_frequency"
  | "hint_usage"
  | "explanation_depth_preference";

export interface TraitEstimate<V = number> {
  value: V;
  confidence: number;      // 0..1 — trust in the estimate
  evidenceCount: number;   // observations behind the estimate
  lastUpdated: string;     // ISO
}

export type NumericTrait = TraitEstimate<number>;
export type CategoricalTrait<T extends string> = TraitEstimate<T>;

export type StudyRhythm =
  | "short-frequent" | "long-focused" | "weekend-intensive"
  | "morning" | "evening" | "consistent" | "irregular" | "unknown";

export type DifficultyPref = "easier" | "balanced" | "harder" | "adaptive";
export type ExplanationDepth = "brief" | "balanced" | "deep";
export type PracticeOrder = "read-first" | "practice-first" | "mixed" | "unknown";

export interface PersonaTraits {
  preferred_session_length: NumericTrait;                   // minutes
  preferred_difficulty: CategoricalTrait<DifficultyPref>;
  confidence_calibration: NumericTrait;                     // -1..+1 (over/under)
  revision_consistency: NumericTrait;                       // 0..1
  recovery_speed: NumericTrait;                             // 0..1 (higher = faster)
  momentum_stability: NumericTrait;                         // 0..1
  study_rhythm: CategoricalTrait<StudyRhythm>;
  time_of_day_productivity: CategoricalTrait<"morning" | "afternoon" | "evening" | "night" | "unknown">;
  concept_reinforcement_need: NumericTrait;                 // 0..1
  practice_preference: CategoricalTrait<PracticeOrder>;
  reading_preference: NumericTrait;                         // 0..1 tendency
  review_preference: NumericTrait;                          // 0..1 tendency
  planner_reliability: NumericTrait;                        // 0..1
  assessment_readiness: NumericTrait;                       // 0..1
  reflection_frequency: NumericTrait;                       // 0..1
  hint_usage: NumericTrait;                                 // 0..1
  explanation_depth_preference: CategoricalTrait<ExplanationDepth>;
}

export function emptyNumeric(value = 0.5): NumericTrait {
  return { value, confidence: 0, evidenceCount: 0, lastUpdated: new Date(0).toISOString() };
}

export function emptyCategorical<T extends string>(value: T): CategoricalTrait<T> {
  return { value, confidence: 0, evidenceCount: 0, lastUpdated: new Date(0).toISOString() };
}

export function defaultTraits(): PersonaTraits {
  return {
    preferred_session_length: emptyNumeric(30),
    preferred_difficulty: emptyCategorical<DifficultyPref>("balanced"),
    confidence_calibration: emptyNumeric(0),
    revision_consistency: emptyNumeric(0.5),
    recovery_speed: emptyNumeric(0.5),
    momentum_stability: emptyNumeric(0.5),
    study_rhythm: emptyCategorical<StudyRhythm>("unknown"),
    time_of_day_productivity: emptyCategorical("unknown"),
    concept_reinforcement_need: emptyNumeric(0.5),
    practice_preference: emptyCategorical<PracticeOrder>("unknown"),
    reading_preference: emptyNumeric(0.5),
    review_preference: emptyNumeric(0.5),
    planner_reliability: emptyNumeric(0.5),
    assessment_readiness: emptyNumeric(0.5),
    reflection_frequency: emptyNumeric(0.5),
    hint_usage: emptyNumeric(0.3),
    explanation_depth_preference: emptyCategorical<ExplanationDepth>("balanced"),
  };
}
