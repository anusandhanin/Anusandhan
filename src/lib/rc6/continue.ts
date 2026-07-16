/**
 * RC6 — Universal "Continue".
 *
 * Every surface that offers a "Continue" affordance MUST call
 * `resolveContinue` so the app has exactly one interpretation:
 * the highest-priority unfinished work across all modules.
 */

import type { ContinueTarget } from "./types";

export type ContinueCandidate = ContinueTarget;

export function resolveContinue(candidates: ContinueCandidate[]): ContinueTarget | undefined {
  if (candidates.length === 0) return undefined;
  return [...candidates]
    .sort((a, b) => b.priority - a.priority)
    .find(Boolean);
}

export function rankContinueCandidates(candidates: ContinueCandidate[], limit = 5): ContinueTarget[] {
  return [...candidates].sort((a, b) => b.priority - a.priority).slice(0, limit);
}
