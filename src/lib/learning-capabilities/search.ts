/**
 * Universal search bridge — asks the registry which capability best
 * matches a natural-language query, using each capability's declared
 * searchIntents(). Consumers (Universal Search) then launch through
 * the orchestrator.
 */

import { learningCapabilityRegistry } from "./registry";
import type { LearningIntent } from "./intents";
import type { CapabilityId } from "./capability";

export interface CapabilitySearchMatch {
  capability: CapabilityId;
  intent: LearningIntent;
  reason: string;
  priority: number;
}

export function matchCapabilitySearch(query: string): CapabilitySearchMatch[] {
  const q = query.trim();
  if (!q) return [];
  const matches: CapabilitySearchMatch[] = [];
  for (const cap of learningCapabilityRegistry.listEnabled()) {
    const intents = cap.searchIntents?.() ?? [];
    for (const si of intents) {
      if (si.patterns.some((p) => p.test(q))) {
        matches.push({
          capability: cap.id,
          intent: si.intent,
          reason: si.reason,
          priority: (si.priority ?? 0.5) + (cap.recommendationPriority ?? 0) * 0.01,
        });
      }
    }
  }
  return matches.sort((a, b) => b.priority - a.priority);
}
