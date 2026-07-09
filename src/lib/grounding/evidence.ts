import type { Citation } from "@/lib/kg/types";
import type { Evidence, EvidenceItem, RetrievalPlan } from "./types";
import type { HybridSearchResponse } from "@/lib/retrieval/types";
import { stableId } from "@/lib/kg/util";

const OFFICIAL_SOURCE_TAGS = new Set([
  "syllabus", "government_pdf", "ncert", "notification", "answer_key",
]);

export function assembleEvidence(
  response: HybridSearchResponse,
  plan: RetrievalPlan,
): Evidence {
  const items: EvidenceItem[] = response.results.map((r) => {
    const source = r.entity.source ?? "";
    const official = OFFICIAL_SOURCE_TAGS.has(source) ||
      (r.entity.metadata.tags ?? []).some((t) => OFFICIAL_SOURCE_TAGS.has(t));
    return {
      id: stableId("evidence", r.entity.id, r.strategy),
      source: (plan.sources.find((s) => r.entity.type.toLowerCase().includes(s.split("_")[0])) ?? "knowledge_graph"),
      entityId: r.entity.id,
      text: (r.entity.description ?? r.entity.summary ?? r.entity.title).slice(0, 1200),
      score: r.score + (official ? 0.15 : 0),
      official,
      citations: r.citations,
      metadata: { type: r.entity.type, ...r.entity.metadata },
    };
  });

  // Dedup by title-hash; keep highest score.
  const byKey = new Map<string, EvidenceItem>();
  let dropped = 0;
  for (const item of items) {
    const key = item.text.toLowerCase().slice(0, 160);
    const prev = byKey.get(key);
    if (!prev || item.score > prev.score) byKey.set(key, item);
    else dropped++;
  }
  const merged = items.length - byKey.size;
  const deduped = [...byKey.values()].sort((a, b) => b.score - a.score);

  // Conflict detection: same source kind + near-duplicate text with different bodies.
  const conflicts: Evidence["conflicts"] = [];
  const groups = new Map<string, EvidenceItem[]>();
  for (const it of deduped) {
    const key = `${it.source}|${(it.metadata.type as string) ?? ""}|${it.text.slice(0, 40).toLowerCase()}`;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(it);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const bodies = new Set(group.map((g) => g.text.trim()));
    if (bodies.size > 1) {
      conflicts.push({ itemIds: group.map((g) => g.id), reason: "conflicting bodies for same source/topic" });
    }
  }

  const citations = dedupeCitations(deduped.flatMap((i) => i.citations));
  return { items: deduped, citations, conflicts, merged, dropped };
}

function dedupeCitations(cs: Citation[]): Citation[] {
  const seen = new Set<string>();
  const out: Citation[] = [];
  for (const c of cs) {
    const key = `${c.sourceId}|${c.documentId ?? ""}|${c.page ?? ""}|${c.section ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c);
  }
  return out;
}
