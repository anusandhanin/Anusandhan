/**
 * Raman Quest — AI Quest Director (pure observer).
 *
 * Consumes rolling RoomResults and emits soft hints the player can apply
 * invisibly — pacing, hint availability, whether to surface a review room
 * or a bonus room next. Never rewrites AI content; only tunes presentation.
 * Complements `adaptation.computeTempo` with directional signals.
 */
import type { RoomResult } from "./types";

export type DirectorHint = {
  /** Suggested next-room difficulty nudge, -1 easier · 0 hold · +1 harder */
  difficultyNudge: -1 | 0 | 1;
  /** Insert a short review room before the next core room. */
  insertReviewRoom: boolean;
  /** Offer an optional bonus room after the next room. */
  offerBonusRoom: boolean;
  /** Suggested Raman line for the inter-room bubble. */
  ramanNote: string;
  /** Confidence in the signal 0..1 (few samples => low confidence). */
  confidence: number;
};

export function directNext(results: RoomResult[]): DirectorHint {
  if (!results.length) {
    return { difficultyNudge: 0, insertReviewRoom: false, offerBonusRoom: false, ramanNote: "Let's begin gently.", confidence: 0.2 };
  }
  const last = results[results.length - 1];
  const recent = results.slice(-3);
  const rollingAcc = avg(recent.map((r) => r.accuracyPct));
  const rollingHints = avg(recent.map((r) => r.hintsUsed));
  const confidence = Math.min(1, results.length / 4);

  if (rollingAcc >= 90 && rollingHints < 0.5) {
    return { difficultyNudge: 1, insertReviewRoom: false, offerBonusRoom: true, ramanNote: "You're mastering this — one harder challenge next.", confidence };
  }
  if (rollingAcc < 55 || last.accuracyPct < 40) {
    return { difficultyNudge: -1, insertReviewRoom: true, offerBonusRoom: false, ramanNote: "Let's revisit the core idea before moving on.", confidence };
  }
  if (rollingHints >= 1.5) {
    return { difficultyNudge: 0, insertReviewRoom: true, offerBonusRoom: false, ramanNote: "Hints are helping — one more practice at this level.", confidence };
  }
  return { difficultyNudge: 0, insertReviewRoom: false, offerBonusRoom: false, ramanNote: "Nice rhythm. Keep going.", confidence };
}

function avg(xs: number[]): number {
  return xs.length ? xs.reduce((s, n) => s + n, 0) / xs.length : 0;
}
