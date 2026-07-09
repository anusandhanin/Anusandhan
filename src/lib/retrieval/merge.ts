import type { RetrievalResult, RetrievalPlan, ConfidenceScore } from "./types";
import type { Citation } from "@/lib/kg/types";

function normalize(rs: RetrievalResult[]): RetrievalResult[] {
  const max = Math.max(1e-9, ...rs.map((r) => r.rawScore));
  return rs.map((r) => ({ ...r, score: r.rawScore / max }));
}

export function mergeResults(groups: RetrievalResult[][], plan: RetrievalPlan): RetrievalResult[] {
  const weights = new Map(plan.strategies.map((s) => [s.id, s.weight]));
  const byId = new Map<string, RetrievalResult>();
  for (const group of groups) {
    const normalized = normalize(group);
    for (const r of normalized) {
      const w = weights.get(r.strategy) ?? 0.1;
      const contribution = r.score * w;
      const existing = byId.get(r.entity.id);
      if (!existing) {
        byId.set(r.entity.id, { ...r, score: contribution, reasons: [...r.reasons, r.strategy] });
      } else {
        existing.score += contribution;
        existing.reasons.push(r.strategy);
      }
    }
  }
  return [...byId.values()].sort((a, b) => b.score - a.score);
}

export interface Reranker {
  rerank(query: string, results: RetrievalResult[]): Promise<RetrievalResult[]>;
}

/** Zero-dependency lexical overlap reranker; swap for BGE/Cohere/Jina in production. */
export const heuristicReranker: Reranker = {
  async rerank(query, results) {
    const qTerms = new Set(query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
    return [...results]
      .map((r) => {
        const hay = [r.entity.title, r.entity.summary ?? "", r.entity.description ?? ""].join(" ").toLowerCase();
        let overlap = 0;
        for (const t of qTerms) if (hay.includes(t)) overlap++;
        const boost = qTerms.size ? overlap / qTerms.size : 0;
        return { ...r, score: r.score * 0.7 + boost * 0.3, reasons: [...r.reasons, "rerank"] };
      })
      .sort((a, b) => b.score - a.score);
  },
};

export function buildCitations(results: RetrievalResult[]): Citation[] {
  const seen = new Set<string>();
  const out: Citation[] = [];
  for (const r of results) {
    for (const c of r.citations) {
      const key = `${c.sourceId}|${c.documentId ?? ""}|${c.page ?? ""}|${c.section ?? ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(c);
    }
  }
  return out;
}

export function scoreConfidence(results: RetrievalResult[]): ConfidenceScore {
  if (!results.length) {
    return { overall: 0, band: "low", agreement: 0, coverage: 0, citationQuality: 0, rerank: 0 };
  }
  const top = results.slice(0, 5);
  const agreement = top.reduce((a, r) => a + new Set(r.reasons).size, 0) / (top.length * 3);
  const coverage = Math.min(1, results.length / 10);
  const citationQuality = top.reduce((a, r) => a + Math.min(1, r.citations.length / 2), 0) / top.length;
  const rerank = top[0]?.score ?? 0;
  const overall = Math.max(0, Math.min(1, agreement * 0.3 + coverage * 0.2 + citationQuality * 0.25 + rerank * 0.25));
  const band = overall >= 0.7 ? "high" : overall >= 0.4 ? "medium" : "low";
  return { overall, band, agreement, coverage, citationQuality, rerank };
}

/** Approximate token count (~4 chars/token). Replace with tiktoken when needed. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function assembleContext(
  results: RetrievalResult[],
  budgetTokens: number,
): { text: string; used: number; included: RetrievalResult[] } {
  const included: RetrievalResult[] = [];
  const parts: string[] = [];
  let used = 0;
  const seenEntity = new Set<string>();
  for (const r of results) {
    if (seenEntity.has(r.entity.id)) continue;
    seenEntity.add(r.entity.id);
    const cite = r.citations[0];
    const citeStr = cite
      ? ` [${cite.sourceId}${cite.page ? `:p${cite.page}` : ""}]`
      : "";
    const snippet = `## ${r.entity.type}: ${r.entity.title}${citeStr}\n${
      r.entity.description ?? r.entity.summary ?? ""
    }`.trim();
    const cost = estimateTokens(snippet);
    if (used + cost > budgetTokens) break;
    parts.push(snippet);
    used += cost;
    included.push(r);
  }
  return { text: parts.join("\n\n"), used, included };
}
