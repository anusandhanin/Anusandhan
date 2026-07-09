/**
 * Retrieval integration barrel (Prompt 21.3).
 */
export {
  retrieve,
  retrieveContext,
  retrieveKnowledge,
  retrieveConversation,
  retrieveNotes,
  type RetrieveOptions,
  type RetrievalResult,
} from "./retrieve";
export { rerank, type RerankContext } from "./rerank";
export { buildContext, type BuildContextOptions, type BuiltContext } from "./context";
export {
  registerGraphResolver,
  expandWithGraph,
  graphExpansionToTerms,
  type GraphResolver,
  type GraphExpansion,
} from "./graph";
