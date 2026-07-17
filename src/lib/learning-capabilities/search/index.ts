/**
 * Universal Search index (V4) — contract layer.
 *
 * Search resolves to CAPABILITIES, never routes. Every capability
 * contributes keywords, aliases, concept slugs, supported artifacts,
 * and a launch action. Consumers query `searchCapabilities()`.
 */

import { listCapabilities } from "../registry/index";
import type { ArtifactKind } from "../model";

export interface SearchContribution {
  capabilityId: string;
  keywords: string[];
  aliases: string[];
  concepts: string[];
  artifacts: ArtifactKind[];
  launchAction: {
    kind: "launch-capability";
    capabilityId: string;
    payload?: Record<string, unknown>;
  };
}

export interface SearchHit {
  capabilityId: string;
  matchedTerm: string;
  score: number;
  action: SearchContribution["launchAction"];
}

const CONTRIBUTIONS = new Map<string, SearchContribution>();

export function registerSearchContribution(c: SearchContribution): void {
  CONTRIBUTIONS.set(c.capabilityId, c);
}

/**
 * Auto-seed contributions from every registered capability using its
 * `searchKeywords`. Adapters may `registerSearchContribution` afterwards
 * to add aliases/concepts.
 */
export function rebuildIndex(): void {
  CONTRIBUTIONS.clear();
  for (const cap of listCapabilities()) {
    if (!cap.supportsSearch) continue;
    CONTRIBUTIONS.set(cap.id, {
      capabilityId: cap.id,
      keywords: cap.searchKeywords,
      aliases: [cap.name.toLowerCase()],
      concepts: [],
      artifacts: cap.producesArtifacts,
      launchAction: { kind: "launch-capability", capabilityId: cap.id },
    });
  }
}

export function searchCapabilities(query: string, limit = 10): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits: SearchHit[] = [];
  for (const c of CONTRIBUTIONS.values()) {
    const bag = [...c.keywords, ...c.aliases, ...c.concepts].map((s) =>
      s.toLowerCase(),
    );
    for (const term of bag) {
      if (term === q) {
        hits.push({ capabilityId: c.capabilityId, matchedTerm: term, score: 1, action: c.launchAction });
        break;
      }
      if (term.startsWith(q)) {
        hits.push({ capabilityId: c.capabilityId, matchedTerm: term, score: 0.7, action: c.launchAction });
        break;
      }
      if (term.includes(q)) {
        hits.push({ capabilityId: c.capabilityId, matchedTerm: term, score: 0.4, action: c.launchAction });
        break;
      }
    }
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function __resetSearch(): void {
  CONTRIBUTIONS.clear();
}
