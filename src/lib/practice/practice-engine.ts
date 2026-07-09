/**
 * Practice Engine — adaptive difficulty + session orchestration helpers.
 *
 * Pure functions. Owns no state directly; consumed by `PracticeSession`.
 */

import type { DifficultyLevel } from "./practice-generator";
import type { SessionSnapshot } from "./practice-session";

const ORDER: DifficultyLevel[] = ["easy", "medium", "hard", "expert"];

function shift(level: DifficultyLevel, delta: number): DifficultyLevel {
  const idx = Math.max(0, Math.min(ORDER.length - 1, ORDER.indexOf(level) + delta));
  return ORDER[idx];
}

/**
 * Adjust difficulty using rolling accuracy over the last N outcomes.
 * Also considers mastery gain and (implicit) learning velocity.
 */
export function adaptDifficulty(state: SessionSnapshot): DifficultyLevel {
  const window = state.outcomes.slice(-3);
  if (!window.length) return state.current_difficulty;
  const acc = window.reduce((s, o) => s + o.result.accuracy, 0) / window.length;
  const gain = window.reduce((s, o) => s + o.result.mastery_gain, 0) / window.length;
  if (acc >= 0.85 && gain >= 0) return shift(state.current_difficulty, +1);
  if (acc <= 0.35) return shift(state.current_difficulty, -1);
  return state.current_difficulty;
}

export function estimateDifficulty(input: {
  historical_accuracy: number;   // 0..1
  mastery: number;               // 0..1
  review_success_rate: number;   // 0..1
  learning_velocity: number;     // q/min
}): DifficultyLevel {
  const score =
    input.historical_accuracy * 0.35 +
    input.mastery * 0.35 +
    input.review_success_rate * 0.2 +
    Math.min(1, input.learning_velocity / 4) * 0.1;
  if (score < 0.35) return "easy";
  if (score < 0.6)  return "medium";
  if (score < 0.85) return "hard";
  return "expert";
}
