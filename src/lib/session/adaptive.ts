/**
 * Adaptive step engine — Easy → Medium → Wrong→reinforce → Hard → PYQ.
 * Pure. No I/O.
 */
import type { Difficulty, SessionAnswer, SessionGoal } from "./types";
import { policyFor } from "./goals";

export interface NextStep {
  difficulty: Difficulty;
  reason: string;
  suggestExplanation: boolean;
  suggestBreak: boolean;
}

const LADDER: Difficulty[] = ["easy", "medium", "hard", "pyq"];

function bump(d: Difficulty, delta: number): Difficulty {
  const i = LADDER.indexOf(d);
  const next = Math.max(0, Math.min(LADDER.length - 1, i + delta));
  return LADDER[next];
}

export function nextStep(history: SessionAnswer[], goal: SessionGoal): NextStep {
  const policy = policyFor(goal);
  if (history.length === 0) {
    return { difficulty: policy.startDifficulty, reason: "Warming up.", suggestExplanation: false, suggestBreak: false };
  }
  const last = history[history.length - 1];
  const recent = history.slice(-3);
  const recentWrong = recent.filter((a) => !a.correct).length;
  const streak = trailingCorrectStreak(history);

  // Just got it wrong → reinforce one step easier.
  if (!last.correct) {
    return {
      difficulty: bump(last.difficulty, -1),
      reason: "Let's reinforce with a simpler one.",
      suggestExplanation: true,
      suggestBreak: false,
    };
  }

  // Two-in-a-row correct at current tier → step up.
  if (streak >= 2) {
    return {
      difficulty: bump(last.difficulty, +1),
      reason: streak >= 4 ? "You're flying — raising the bar." : "Nice — trying a harder one.",
      suggestExplanation: false,
      suggestBreak: history.length > 0 && history.length % 20 === 0,
    };
  }

  // Recent turbulence → hold difficulty, keep hints on.
  if (recentWrong >= 2) {
    return {
      difficulty: last.difficulty,
      reason: "Holding steady while things settle.",
      suggestExplanation: true,
      suggestBreak: false,
    };
  }

  return {
    difficulty: last.difficulty,
    reason: "Keep going.",
    suggestExplanation: false,
    suggestBreak: false,
  };
}

function trailingCorrectStreak(h: SessionAnswer[]): number {
  let n = 0;
  for (let i = h.length - 1; i >= 0; i--) {
    if (h[i].correct) n++; else break;
  }
  return n;
}

/** Rolling accuracy over the last N answers, 0..100. */
export function rollingAccuracy(h: SessionAnswer[], window = 10): number {
  const slice = h.slice(-window);
  if (!slice.length) return 0;
  return Math.round((slice.filter((a) => a.correct).length / slice.length) * 100);
}

/** Compare stated confidence vs correctness → illusion-of-competence flag. */
export function confidenceIllusion(h: SessionAnswer[]): number {
  const rated = h.filter((a) => a.confidence);
  if (!rated.length) return 0;
  const misled = rated.filter((a) => a.confidence === "high" && !a.correct).length;
  return Math.round((misled / rated.length) * 100);
}

/**
 * Adaptive v2 signals — richer inputs (confidence, latency, retries,
 * hint usage, skip rate). Pure. Falls back to nextStep() semantics if
 * signals are absent, so existing callers are unaffected.
 */
export interface AdaptiveSignals {
  hintUsage?: number;   // 0..1
  skipRate?: number;    // 0..1
  retries?: number;
  avgLatencyMs?: number;
}

export function nextStepV2(history: SessionAnswer[], goal: SessionGoal, signals: AdaptiveSignals = {}): NextStep {
  const base = nextStep(history, goal);
  const hint = signals.hintUsage ?? 0;
  const skip = signals.skipRate ?? 0;
  const latency = signals.avgLatencyMs ?? 0;

  // Heavy hint usage or high skip rate → hold difficulty and suggest explanation.
  if (hint > 0.5 || skip > 0.3) {
    return { ...base, difficulty: base.difficulty === "easy" ? "easy" : base.difficulty, suggestExplanation: true };
  }
  // Very fast + accurate → suggest a break less often, push harder.
  if (latency > 0 && latency < 4000 && rollingAccuracy(history) >= 85) {
    return { ...base, suggestBreak: false };
  }
  return base;
}
