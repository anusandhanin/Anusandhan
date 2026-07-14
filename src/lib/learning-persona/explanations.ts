/**
 * Structured reasoning helper — builds the "why" behind a recommendation
 * so every surface can explain its decision consistently.
 */

import { getPersonaSnapshot } from "./snapshot";

export interface RecommendationExplanation {
  headline: string;
  reasons: string[];
  personaContribution: string[];
}

export function explainRecommendation(
  user_id: string,
  headline: string,
  baseReasons: string[] = [],
): RecommendationExplanation {
  const snap = getPersonaSnapshot(user_id);
  const personaContribution: string[] = [];
  if (!snap.disabled) personaContribution.push(...snap.reasoning);
  return { headline, reasons: baseReasons, personaContribution };
}
