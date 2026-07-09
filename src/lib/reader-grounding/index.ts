/**
 * Reader Grounding Layer — public surface.
 *
 * Additive layer that connects the Reader to the Raman Intelligence
 * Platform (Hybrid Retrieval, Knowledge Graph, Grounding, Events).
 * Reuses existing infrastructure; never replaces it.
 */

export {
  buildGroundingPackage,
  type GroundingPackage,
  type BuildGroundingInput,
} from "./reader-grounding";

export {
  configureReaderRetrieval,
  retrieveForReader,
  type RetrievalSource,
  type RetrievedDocument,
  type RetrievalRequest,
  type RetrievalResult,
} from "./reader-retrieval";

export {
  configureReaderKGExpander,
  expandKnowledgeGraph,
  type KGExpansion,
  type KGExpander,
} from "./reader-context-expander";

export { rankDocuments, type RankedDocument } from "./reader-ranking";

export {
  getGroundingCache,
  setGroundingCache,
  invalidateGroundingCache,
  getGroundingCacheStats,
  _resetGroundingCacheForTests,
  type InvalidateReason,
} from "./reader-grounding-cache";

export {
  READER_GROUNDING_EVENTS,
  emitGroundingEvent,
  type ReaderGroundingEventName,
} from "./reader-grounding-events";
