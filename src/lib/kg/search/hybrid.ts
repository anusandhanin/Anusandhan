import type { EntityMetadata, KGEntity } from "../types";
import { KnowledgeGraph } from "../graph/knowledge-graph";
import { EmbeddingProvider, EmbeddingStore, cosine } from "../embeddings/store";

export interface SearchFilters {
  exam?: string;
  subject?: string;
  language?: string;
  difficulty?: EntityMetadata["difficulty"];
  types?: KGEntity["type"][];
}

export interface SearchHit {
  entity: KGEntity;
  score: number;
  reasons: ("keyword" | "vector" | "graph" | "rerank")[];
}

function keywordScore(entity: KGEntity, query: string): number {
  const q = query.toLowerCase();
  const hay = [entity.title, entity.summary ?? "", entity.description ?? "", ...(entity.metadata.tags ?? [])].join(" ").toLowerCase();
  if (!q) return 0;
  const terms = q.split(/\s+/).filter(Boolean);
  let score = 0;
  for (const t of terms) if (hay.includes(t)) score += 1;
  return terms.length ? score / terms.length : 0;
}

function passesFilters(e: KGEntity, f: SearchFilters): boolean {
  if (f.exam && e.metadata.exam !== f.exam) return false;
  if (f.subject && e.metadata.subject !== f.subject) return false;
  if (f.language && e.metadata.language !== f.language) return false;
  if (f.difficulty && e.metadata.difficulty !== f.difficulty) return false;
  if (f.types && !f.types.includes(e.type)) return false;
  return true;
}

export class HybridSearch {
  constructor(
    private graph: KnowledgeGraph,
    private embeddings: EmbeddingStore,
    private queryEmbedder: EmbeddingProvider,
  ) {}

  async search(query: string, opts: { filters?: SearchFilters; limit?: number; expandDepth?: number } = {}): Promise<SearchHit[]> {
    const filters = opts.filters ?? {};
    const limit = opts.limit ?? 20;
    const [qvec] = await this.queryEmbedder.embed([query]);
    const candidates = this.graph.allEntities().filter((e) => passesFilters(e, filters));
    const hits: SearchHit[] = candidates.map((entity) => {
      const kw = keywordScore(entity, query);
      const ev = this.embeddings.get(entity.id);
      const vec = ev ? cosine(qvec, ev.vector) : 0;
      const score = kw * 0.4 + vec * 0.6;
      const reasons: SearchHit["reasons"] = [];
      if (kw > 0) reasons.push("keyword");
      if (vec > 0) reasons.push("vector");
      return { entity, score, reasons };
    });

    const top = hits.sort((a, b) => b.score - a.score).slice(0, limit);
    if (opts.expandDepth && opts.expandDepth > 0) {
      const expanded = new Map<string, SearchHit>();
      for (const h of top) expanded.set(h.entity.id, h);
      for (const h of top) {
        for (const n of this.graph.neighbors(h.entity.id, opts.expandDepth)) {
          if (!expanded.has(n.id) && passesFilters(n, filters)) {
            expanded.set(n.id, { entity: n, score: h.score * 0.5, reasons: ["graph"] });
          }
        }
      }
      return [...expanded.values()].sort((a, b) => b.score - a.score).slice(0, limit);
    }
    return top;
  }
}
