/**
 * Reader Grounding orchestrator.
 *
 * Composes: retrieval -> KG expansion -> ranking -> grounding package.
 * Emits workflow events at every stage. Never calls an LLM here — the
 * package is consumed by `reader-ai/reader-prompts.ts` and the existing
 * AI Orchestrator.
 */

import type { ReaderContext, ReaderConceptRef } from "@/lib/reader-ai/reader-ai-types";
import { retrieveForReader, type RetrievalResult, type RetrievalSource } from "./reader-retrieval";
import { expandKnowledgeGraph, type KGExpansion } from "./reader-context-expander";
import { rankDocuments, type RankedDocument } from "./reader-ranking";
import {
  getGroundingCache, setGroundingCache,
} from "./reader-grounding-cache";
import { READER_GROUNDING_EVENTS, emitGroundingEvent } from "./reader-grounding-events";

export type GroundingPackage = {
  version: "1.0.0";
  correlation_id: string;
  user_id: string;
  note_id: string;
  chapter_id?: string | null;
  query: string;
  current_context: {
    quote?: string;
    paragraph_index?: number | null;
    surrounding: string[];
  };
  supporting_concepts: ReaderConceptRef[];
  related_concepts: ReaderConceptRef[];
  prerequisites: ReaderConceptRef[];
  related_notes: RankedDocument[];
  previous_mistakes: string[];
  revision_history: string[];
  recommended_explanations: RankedDocument[];
  relevant_pyqs: RankedDocument[];
  relevant_mocks: RankedDocument[];
  relevant_flashcards: RankedDocument[];
  relevant_ai_conversations: RankedDocument[];
  kg_expansion: KGExpansion;
  sources_used: RetrievalSource[];
  metrics: {
    retrieval_ms: number;
    ranking_ms: number;
    total_ms: number;
    doc_count: number;
    cache_status: "hit" | "miss";
  };
};

export type BuildGroundingInput = {
  context: ReaderContext;
  query: string;
};

function bucket(docs: RankedDocument[], source: RetrievalSource): RankedDocument[] {
  return docs.filter((d) => d.source === source);
}

export async function buildGroundingPackage(
  input: BuildGroundingInput,
): Promise<GroundingPackage> {
  const { context, query } = input;
  const user_id = context.student.user_id;
  const note_id = context.note.id;
  const chapter_id = context.position.chapter_id ?? context.note.chapter ?? null;
  const correlation_id = context.workflow.correlation_id;

  const cacheKey = { user_id, note_id, chapter_id, query };
  const cached = getGroundingCache(cacheKey);
  if (cached) {
    cached.metrics.cache_status = "hit";
    return cached;
  }

  const t0 = Date.now();
  void emitGroundingEvent({
    user_id,
    name: READER_GROUNDING_EVENTS.Started,
    correlation_id,
    payload: { note_id, chapter_id, query },
  });

  let retrieval: RetrievalResult;
  try {
    retrieval = await retrieveForReader({ query, context });
  } catch {
    // Fallback: only what the reader already has.
    retrieval = {
      documents: [],
      latency_ms: Date.now() - t0,
      sources: ["current_chapter", "current_note"],
    };
    void emitGroundingEvent({
      user_id, name: READER_GROUNDING_EVENTS.Failed, correlation_id,
      payload: { stage: "retrieval" },
    });
  }
  void emitGroundingEvent({
    user_id, name: READER_GROUNDING_EVENTS.RetrievalCompleted, correlation_id,
    payload: { count: retrieval.documents.length, latency_ms: retrieval.latency_ms },
  });

  const expansion = await expandKnowledgeGraph(context);
  void emitGroundingEvent({
    user_id, name: READER_GROUNDING_EVENTS.ContextExpanded, correlation_id,
    payload: { concept_count: expansion.related.length + expansion.prerequisites.length },
  });

  const tRank = Date.now();
  const ranked = rankDocuments(retrieval.documents, context);
  const ranking_ms = Date.now() - tRank;
  void emitGroundingEvent({
    user_id, name: READER_GROUNDING_EVENTS.RankingCompleted, correlation_id,
    payload: { ranked: ranked.length, latency_ms: ranking_ms },
  });

  const pkg: GroundingPackage = {
    version: "1.0.0",
    correlation_id,
    user_id,
    note_id,
    chapter_id,
    query,
    current_context: {
      quote: context.selection?.quote,
      paragraph_index: context.position.paragraph_index,
      surrounding: context.selection?.surrounding ?? [],
    },
    supporting_concepts: context.knowledge_graph.concepts,
    related_concepts: expansion.related,
    prerequisites: expansion.prerequisites,
    related_notes: bucket(ranked, "previous_notes").concat(bucket(ranked, "ai_notes")),
    previous_mistakes: context.mastery.recent_mistakes,
    revision_history: bucket(ranked, "revision").map((r) => r.title),
    recommended_explanations: bucket(ranked, "current_chapter").concat(bucket(ranked, "knowledge_graph")).slice(0, 5),
    relevant_pyqs: bucket(ranked, "pyqs"),
    relevant_mocks: bucket(ranked, "mocks"),
    relevant_flashcards: bucket(ranked, "flashcards"),
    relevant_ai_conversations: bucket(ranked, "ai_conversations"),
    kg_expansion: expansion,
    sources_used: retrieval.sources,
    metrics: {
      retrieval_ms: retrieval.latency_ms,
      ranking_ms,
      total_ms: Date.now() - t0,
      doc_count: ranked.length,
      cache_status: "miss",
    },
  };

  setGroundingCache(cacheKey, pkg);
  void emitGroundingEvent({
    user_id, name: READER_GROUNDING_EVENTS.Completed, correlation_id,
    payload: { total_ms: pkg.metrics.total_ms, docs: pkg.metrics.doc_count },
  });

  return pkg;
}
