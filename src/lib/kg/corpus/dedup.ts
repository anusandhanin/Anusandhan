import type { KnowledgeGraph } from "../graph/knowledge-graph";
import type { KGEntity } from "../types";

/** Detect duplicate entities of the same type via shared slug prefix / title similarity. */
export function findDuplicates(graph: KnowledgeGraph): { canonical: KGEntity; duplicates: KGEntity[] }[] {
  const byKey = new Map<string, KGEntity[]>();
  for (const e of graph.allEntities()) {
    const key = `${e.type}::${normalize(e.title)}`;
    (byKey.get(key) ?? byKey.set(key, []).get(key)!).push(e);
  }
  const clusters: { canonical: KGEntity; duplicates: KGEntity[] }[] = [];
  for (const group of byKey.values()) {
    if (group.length < 2) continue;
    const sorted = [...group].sort((a, b) =>
      b.qualityScore + b.confidenceScore - (a.qualityScore + a.confidenceScore)
    );
    clusters.push({ canonical: sorted[0], duplicates: sorted.slice(1) });
  }
  return clusters;
}

function normalize(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
