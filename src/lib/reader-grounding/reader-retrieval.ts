/**
 * Reader Retrieval Adapter.
 *
 * Reuses the existing Hybrid Retrieval Engine (`@/lib/kg/search/hybrid`)
 * when a caller injects a configured `HybridSearch` instance. Never
 * instantiates its own KG or embeddings — callers pass one in via
 * `configureReaderRetrieval` at platform bootstrap.
 *
 * When no retriever is configured the adapter degrades to a safe
 * in-context fallback so the Reader remains fully functional.
 */

import type { HybridSearch, SearchHit } from "@/lib/kg/search/hybrid";
import type { ReaderContext } from "@/lib/reader-ai/reader-ai-types";

export type RetrievalSource =
  | "current_chapter" | "current_note" | "knowledge_graph"
  | "previous_notes" | "ai_notes" | "flashcards" | "mind_maps"
  | "revision" | "pyqs" | "mocks" | "ai_conversations"
  | "bookmarks" | "highlights" | "annotations"
  | "official_resources" | "daily_mission"
  | "weak_topics" | "recent_mistakes" | "mastery_history";

export type RetrievedDocument = {
  id: string;
  source: RetrievalSource;
  title: string;
  snippet: string;
  score: number;
  concept_ids?: string[];
  url?: string;
};

export type RetrievalRequest = {
  query: string;
  context: ReaderContext;
  limit?: number;
};

export type RetrievalResult = {
  documents: RetrievedDocument[];
  latency_ms: number;
  sources: RetrievalSource[];
};

let injectedRetriever: HybridSearch | null = null;

export function configureReaderRetrieval(retriever: HybridSearch | null): void {
  injectedRetriever = retriever;
}

function contextFallback(req: RetrievalRequest): RetrievedDocument[] {
  const docs: RetrievedDocument[] = [];
  const { context } = req;
  if (context.selection?.quote) {
    docs.push({
      id: `sel_${context.position.paragraph_index ?? 0}`,
      source: "current_chapter",
      title: context.note.chapter ?? context.note.title,
      snippet: context.selection.quote,
      score: 1,
    });
  }
  docs.push({
    id: `note_${context.note.id}`,
    source: "current_note",
    title: context.note.title,
    snippet: context.note.topic ?? context.note.chapter ?? context.note.title,
    score: 0.8,
  });
  for (const h of context.highlights.slice(0, 3)) {
    docs.push({ id: `hl_${h.id}`, source: "highlights", title: "Highlight", snippet: h.quote, score: 0.5 });
  }
  for (const a of context.annotations.slice(0, 3)) {
    docs.push({ id: `an_${a.id}`, source: "annotations", title: "Note", snippet: a.body ?? "", score: 0.4 });
  }
  return docs;
}

function mapHits(hits: SearchHit[]): RetrievedDocument[] {
  return hits.map((h) => ({
    id: h.entity.id,
    source: "knowledge_graph",
    title: h.entity.title,
    snippet: h.entity.summary ?? h.entity.description ?? "",
    score: h.score,
    concept_ids: [h.entity.id],
  }));
}

export async function retrieveForReader(req: RetrievalRequest): Promise<RetrievalResult> {
  const t0 = Date.now();
  const limit = req.limit ?? 12;
  const fallback = contextFallback(req);
  let hybrid: RetrievedDocument[] = [];
  if (injectedRetriever) {
    try {
      const hits = await injectedRetriever.search(req.query, {
        limit,
        filters: {
          exam: req.context.student.exam ?? undefined,
          subject: req.context.student.subject ?? undefined,
        },
      });
      hybrid = mapHits(hits);
    } catch {
      hybrid = [];
    }
  }
  const documents = [...fallback, ...hybrid].slice(0, limit);
  const sources = Array.from(new Set(documents.map((d) => d.source)));
  return { documents, latency_ms: Date.now() - t0, sources };
}
