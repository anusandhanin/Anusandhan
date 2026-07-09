import type { KGEntity, EntityType } from "@/lib/kg/types";
import type { KnowledgeGraph } from "@/lib/kg/graph/knowledge-graph";
import { EmbeddingStore, EmbeddingProvider, cosine } from "@/lib/kg/embeddings/store";
import type { RetrievalQuery, RetrievalResult, RetrievalStrategyId, Provenance } from "./types";
import { nowIso } from "@/lib/kg/util";

const INDEX_VERSION = "1.0.0";
const PIPELINE_VERSION = "retrieval-1.0.0";

function provenanceFor(e: KGEntity, strategy: RetrievalStrategyId): Provenance {
  return {
    entityId: e.id,
    embeddingId: e.embeddingId,
    graphNodeId: e.id,
    indexVersion: INDEX_VERSION,
    pipelineVersion: PIPELINE_VERSION,
    strategy,
    retrievedAt: nowIso(),
  };
}

function passesFilters(e: KGEntity, q: RetrievalQuery): boolean {
  if (q.exam && e.metadata.exam !== q.exam) return false;
  if (q.subject && e.metadata.subject !== q.subject) return false;
  if (q.chapter && e.metadata.chapter !== q.chapter) return false;
  if (q.topic && e.metadata.topic !== q.topic) return false;
  if (q.language && e.metadata.language !== q.language) return false;
  if (q.difficulty && e.metadata.difficulty !== q.difficulty) return false;
  if (q.types && !q.types.includes(e.type)) return false;
  return true;
}

function toResult(
  e: KGEntity, strategy: RetrievalStrategyId, rawScore: number, reasons: string[],
): RetrievalResult {
  return {
    entity: e,
    strategy,
    score: rawScore,
    rawScore,
    reasons,
    citations: e.citations ?? [],
    provenance: provenanceFor(e, strategy),
    metadata: e.metadata,
  };
}

export interface RetrieverContext {
  graph: KnowledgeGraph;
  embeddings: EmbeddingStore;
  embedder: EmbeddingProvider;
}

export interface Retriever {
  id: RetrievalStrategyId;
  retrieve(query: RetrievalQuery, limit: number, ctx: RetrieverContext): Promise<RetrievalResult[]>;
}

/* ---------- Vector ---------- */
export const VectorRetriever: Retriever = {
  id: "vector",
  async retrieve(q, limit, { graph, embeddings, embedder }) {
    const [qvec] = await embedder.embed([q.text]);
    const hits: RetrievalResult[] = [];
    for (const e of graph.allEntities()) {
      if (!passesFilters(e, q)) continue;
      const ev = embeddings.get(e.id);
      if (!ev) continue;
      const s = cosine(qvec, ev.vector);
      if (s > 0) hits.push(toResult(e, "vector", s, [`cosine=${s.toFixed(3)}`]));
    }
    return hits.sort((a, b) => b.score - a.score).slice(0, limit);
  },
};

/* ---------- Keyword (BM25-lite) ---------- */
export const KeywordRetriever: Retriever = {
  id: "keyword",
  async retrieve(q, limit, { graph }) {
    const terms = q.text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    const entities = graph.allEntities().filter((e) => passesFilters(e, q));
    const df = new Map<string, number>();
    for (const t of terms) {
      let c = 0;
      for (const e of entities) if (fieldText(e).includes(t)) c++;
      df.set(t, c);
    }
    const N = Math.max(1, entities.length);
    const results: RetrievalResult[] = [];
    for (const e of entities) {
      const hay = fieldText(e);
      let score = 0;
      for (const t of terms) {
        if (!hay.includes(t)) continue;
        const idf = Math.log(1 + (N - (df.get(t) ?? 0) + 0.5) / ((df.get(t) ?? 0) + 0.5));
        score += idf;
      }
      if (score > 0) results.push(toResult(e, "keyword", score, [`bm25=${score.toFixed(2)}`]));
    }
    return results.sort((a, b) => b.score - a.score).slice(0, limit);
  },
};

function fieldText(e: KGEntity): string {
  return [e.title, e.summary ?? "", e.description ?? "", ...(e.metadata.tags ?? [])]
    .join(" ").toLowerCase();
}

/* ---------- Graph traversal ---------- */
export const GraphRetriever: Retriever = {
  id: "graph",
  async retrieve(q, limit, { graph }) {
    const seeds = graph.allEntities()
      .filter((e) => passesFilters(e, q))
      .filter((e) => e.title.toLowerCase().includes(q.text.toLowerCase().slice(0, 60)))
      .slice(0, 5);
    const visited = new Map<string, RetrievalResult>();
    for (const seed of seeds) {
      visited.set(seed.id, toResult(seed, "graph", 1, ["seed"]));
      for (const n of graph.neighbors(seed.id, 2)) {
        if (!passesFilters(n, q) || visited.has(n.id)) continue;
        visited.set(n.id, toResult(n, "graph", 0.6, ["neighbor"]));
      }
    }
    return [...visited.values()].sort((a, b) => b.score - a.score).slice(0, limit);
  },
};

/* ---------- Metadata ---------- */
export const MetadataRetriever: Retriever = {
  id: "metadata",
  async retrieve(q, limit, { graph }) {
    const results = graph.allEntities()
      .filter((e) => passesFilters(e, q))
      .map((e) => toResult(e, "metadata", scoreMeta(e, q), ["metadata-match"]));
    return results.sort((a, b) => b.score - a.score).slice(0, limit);
  },
};
function scoreMeta(e: KGEntity, q: RetrievalQuery): number {
  let s = 0;
  if (q.exam && e.metadata.exam === q.exam) s += 0.4;
  if (q.subject && e.metadata.subject === q.subject) s += 0.3;
  if (q.topic && e.metadata.topic === q.topic) s += 0.3;
  return s || 0.1;
}

/* ---------- Typed retrievers (formula/pyq/notes/flashcard/concept/resource) ---------- */
const typedRetriever = (id: RetrievalStrategyId, types: EntityType[]): Retriever => ({
  id,
  async retrieve(q, limit, ctx) {
    const bounded: RetrievalQuery = { ...q, types: types as unknown as string[] };
    const vec = await VectorRetriever.retrieve(bounded, limit, ctx);
    if (vec.length) return vec.map((r) => ({ ...r, strategy: id }));
    return KeywordRetriever.retrieve(bounded, limit, ctx).then((rs) =>
      rs.map((r) => ({ ...r, strategy: id })),
    );
  },
});

export const FormulaRetriever = typedRetriever("formula", ["Formula", "Theorem", "Rule"]);
export const PYQRetriever = typedRetriever("pyq", ["PreviousYearQuestion"]);
export const NotesRetriever = typedRetriever("notes", ["Document", "Example", "WorkedExample", "Explanation"]);
export const FlashcardRetriever = typedRetriever("flashcard", ["Flashcard"]);
export const ConceptRetriever = typedRetriever("concept", ["Concept", "Definition", "Topic", "Subtopic"]);
export const ResourceRetriever = typedRetriever("resource", ["Resource", "Reference", "Video", "Image", "Document"]);

export const defaultRetrievers: Record<RetrievalStrategyId, Retriever> = {
  vector: VectorRetriever,
  keyword: KeywordRetriever,
  graph: GraphRetriever,
  metadata: MetadataRetriever,
  formula: FormulaRetriever,
  pyq: PYQRetriever,
  notes: NotesRetriever,
  flashcard: FlashcardRetriever,
  concept: ConceptRetriever,
  resource: ResourceRetriever,
};
