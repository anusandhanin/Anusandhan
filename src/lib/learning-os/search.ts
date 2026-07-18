/**
 * Search Runtime — universal search over Capabilities, Artifacts,
 * Concepts, and Sessions. Never over routes.
 */

import { runtime } from "./runtime";
import { artifacts } from "./artifact";
import { graph } from "./graph";
import { emit } from "./telemetry";
import type { ArtifactId, CapabilityId, ConceptId, UserId } from "./types";

export type SearchResultKind = "capability" | "artifact" | "concept";

export interface SearchResult {
  kind: SearchResultKind;
  id: string;
  title: string;
  reason: string;
  score: number;
  capabilityId?: CapabilityId;
  artifactId?: ArtifactId;
  conceptId?: ConceptId;
}

function scoreText(query: string, target: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const t = target.toLowerCase();
  if (t === q) return 1;
  if (t.startsWith(q)) return 0.85;
  if (t.includes(q)) return 0.6;
  const tokens = q.split(/\s+/).filter(Boolean);
  const hits = tokens.filter((tok) => t.includes(tok)).length;
  return hits ? (hits / tokens.length) * 0.5 : 0;
}

export function search(query: string, opts: { userId?: UserId; limit?: number } = {}): SearchResult[] {
  const results: SearchResult[] = [];
  const q = query.trim();
  if (!q) return results;

  for (const cap of runtime.listEnabled()) {
    if (!cap.declaration.supportsSearch) continue;
    let best = 0;
    for (const kw of [cap.declaration.name, cap.declaration.description, ...cap.declaration.searchKeywords]) {
      best = Math.max(best, scoreText(q, kw));
    }
    for (const matcher of cap.declaration.searchIntents ?? []) {
      best = Math.max(best, matcher(q));
    }
    if (best > 0.15) {
      results.push({
        kind: "capability",
        id: cap.declaration.id,
        title: cap.declaration.name,
        reason: cap.declaration.description,
        score: best,
        capabilityId: cap.declaration.id,
      });
    }
  }

  const artifactPool = opts.userId ? artifacts.listByUser(opts.userId) : [];
  for (const a of artifactPool) {
    const score = scoreText(q, a.title ?? a.kind);
    if (score > 0.2) {
      results.push({
        kind: "artifact",
        id: a.id,
        title: a.title ?? `${a.kind} · ${a.id.slice(0, 6)}`,
        reason: `${a.kind} from ${a.capabilityId}`,
        score,
        capabilityId: a.capabilityId,
        artifactId: a.id,
      });
    }
  }

  for (const node of graph.listNodes("concept")) {
    const label = node.label ?? node.id.replace(/^con:/, "");
    const score = scoreText(q, label);
    if (score > 0.25) {
      results.push({
        kind: "concept",
        id: node.id,
        title: label,
        reason: "Concept",
        score,
        conceptId: node.id.replace(/^con:/, ""),
      });
    }
  }

  emit({ name: "search.performed", userId: opts.userId, at: new Date().toISOString(), payload: { query: q, count: results.length } });
  return results.sort((a, b) => b.score - a.score).slice(0, opts.limit ?? 20);
}
