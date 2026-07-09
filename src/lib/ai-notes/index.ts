/**
 * AI Notes — public surface.
 *
 * Additive AI writing layer for the Smart Notes Workspace. Everything is
 * routed through the existing AI Orchestrator, Reader Grounding, and
 * Event Bus — no direct provider calls, no duplicated retrieval, no
 * Knowledge Graph writes.
 */

export {
  AI_NOTE_TOOLS, getAINoteTool,
  type AINoteAction, type AINoteTool, type AINoteInsertMode,
} from "./ai-notes-tools";

export {
  buildAINoteContext, type AINoteContext, type BuildAINoteContextInput,
} from "./ai-notes-context";

export {
  buildAINotePrompt, type AINotePromptBundle,
} from "./ai-notes-prompts";

export {
  runAINote, cancelAINoteRun, markAINoteEdited,
  type RunAINoteInput, type RunAINoteResult,
} from "./ai-notes-actions";

export {
  streamAINoteResult,
  type StreamHandlers, type StreamHandle, type StreamOptions,
} from "./ai-notes-stream";

export {
  AI_NOTE_EVENTS, publishAINoteEvent, type AINoteEventName,
} from "./ai-notes-events";

export {
  readAINoteMemory, writeAINoteMemory,
  recordAcceptance, recordEdit, recordRegeneration,
  type AINoteMemory, type AINoteStyle, type AINoteStructure, type AINoteDepth, type AINoteLanguage,
} from "./ai-notes-memory";

export {
  recordAINoteTurn, getAINoteHistory, lastAINoteTurn,
  markAcceptance, markEdited, _resetAINoteHistoryForTests,
  type AINoteTurn,
} from "./ai-notes-history";
