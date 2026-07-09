/**
 * Reader AI — public entrypoint.
 *
 * The Reader imports everything from here. Internal modules stay decoupled
 * from the Reader UI and from any provider SDK.
 */

export * from "./reader-ai-types";
export {
  buildReaderContext,
  type BuildReaderContextInput,
} from "./reader-context";
export { buildReaderPrompt } from "./reader-prompts";
export { READER_TOOLS, getReaderTool, type ReaderTool } from "./reader-tools";
export { runReaderAI, type RunReaderAIOptions } from "./reader-actions";
export {
  streamText,
  type StreamChunk,
  type StreamOptions,
} from "./reader-stream";
export {
  buildReaderCitations,
  classifyResponseKind,
} from "./reader-citations";
export { suggestFollowups } from "./reader-followups";
export {
  computeReaderSuggestions,
  type ReaderSuggestion,
} from "./reader-suggestions";
export {
  loadReaderHistory,
  saveReaderHistory,
  appendReaderTurn,
  clearReaderHistory,
} from "./reader-history";
export {
  readReaderMemory,
  recordReaderMemory,
  type ReaderMemoryDelta,
} from "./reader-memory";
