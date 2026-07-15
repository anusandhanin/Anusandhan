/**
 * Retention prediction — lightweight heuristic based on Ebbinghaus-style
 * decay tempered by confidence, latency, and difficulty spread.
 * Pure; not a substitute for a full SRS model.
 */
import type { SessionAnswer } from "./types";

export interface RetentionEstimate {
  short: number;   // 1 day
  medium: number;  // 7 days
  long: number;    // 30 days
  headline: string;
}

const DIFFICULTY_WEIGHT: Record<string, number> = { easy: 0.7, medium: 1, hard: 1.2, pyq: 1.35 };

export function estimateRetention(answers: SessionAnswer[]): RetentionEstimate {
  if (!answers.length) return { short: 0, medium: 0, long: 0, headline: "Not enough signal yet." };
  let score = 0;
  let weight = 0;
  for (const a of answers) {
    const w = DIFFICULTY_WEIGHT[a.difficulty] ?? 1;
    const conf = a.confidence === "high" ? 1 : a.confidence === "some" ? 0.7 : 0.5;
    const speedPenalty = a.timeMs < 3000 ? 0.85 : 1;
    const s = a.correct ? conf * speedPenalty : 0.15;
    score += s * w;
    weight += w;
  }
  const base = Math.max(0, Math.min(1, score / (weight || 1)));
  const short = Math.round(base * 100);
  const medium = Math.round(base * 100 * 0.82);
  const long = Math.round(base * 100 * 0.62);
  const headline =
    long >= 70 ? "Likely to stick — spaced review will lock it in."
    : long >= 50 ? "Solid short-term recall — schedule a revision in 3 days."
    : "Review this within 24 hours before it fades.";
  return { short, medium, long, headline };
}
