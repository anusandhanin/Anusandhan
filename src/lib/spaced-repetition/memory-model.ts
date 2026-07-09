/**
 * Spaced Repetition — memory model.
 *
 * A minimal Half-Life-Regression-style model. Each card carries a
 * `stability` (in days) and `difficulty` (0..1). Retention decays
 * exponentially with elapsed time, following the standard forgetting
 * curve: `R(t) = exp(-t / stability)`. Pure math — no storage.
 */

export type Grade = "again" | "hard" | "good" | "easy";

export type MemoryState = {
  stability: number;      // days – half-life-ish
  difficulty: number;     // 0..1 – higher = harder to retain
  reps: number;           // consecutive successful reviews
  lapses: number;
  last_reviewed_at?: string;  // ISO
  last_grade?: Grade;
  velocity: number;       // stability delta per review (learning velocity)
};

export function defaultMemoryState(): MemoryState {
  return { stability: 0.5, difficulty: 0.3, reps: 0, lapses: 0, velocity: 0 };
}

export function gradeToScore(g: Grade): number {
  switch (g) {
    case "again": return 0;
    case "hard":  return 0.4;
    case "good":  return 0.7;
    case "easy":  return 1.0;
  }
}

/** Retrievability: probability the card is recalled right now. */
export function retrievability(state: MemoryState, now = new Date()): number {
  if (!state.last_reviewed_at || state.stability <= 0) return 0;
  const elapsedDays = Math.max(0, (now.getTime() - Date.parse(state.last_reviewed_at)) / 86_400_000);
  return Math.exp(-elapsedDays / state.stability);
}

/** Confidence in memory (0..1): monotone in stability, penalised by lapses. */
export function memoryConfidence(state: MemoryState): number {
  const s = 1 - Math.exp(-state.stability / 30);        // saturates around 30 days
  const lapsePenalty = Math.min(0.3, state.lapses * 0.05);
  return Math.max(0, Math.min(1, s - lapsePenalty));
}

/** Update memory state after a review. Deterministic and pure. */
export function updateMemory(state: MemoryState, grade: Grade, now = new Date()): MemoryState {
  const score = gradeToScore(grade);
  const R = retrievability(state, now);
  const success = score >= 0.4;
  const surprise = Math.abs(score - R);
  const difficulty = Math.max(0, Math.min(1,
    state.difficulty + (success ? -0.05 * (score - 0.5) : 0.15) - 0.02 * (R > 0.9 ? 1 : 0)
  ));
  const easinessBoost = 1 + (1 - difficulty) * (score - 0.5);
  const nextStability = success
    ? Math.max(1, state.stability * Math.max(1.1, easinessBoost) + score)
    : Math.max(0.5, state.stability * 0.4);
  const reps = success ? state.reps + 1 : 0;
  const lapses = success ? state.lapses : state.lapses + 1;
  const velocity = nextStability - state.stability;
  return {
    stability: Number(nextStability.toFixed(3)),
    difficulty: Number(difficulty.toFixed(3)),
    reps,
    lapses,
    last_reviewed_at: now.toISOString(),
    last_grade: grade,
    velocity: Number(velocity.toFixed(3)),
  };
}
