/**
 * Reader AI — canonical types.
 *
 * Every AI interaction in the Reader flows through a typed context, a typed
 * action, a typed response, and a typed conversation turn. Nothing here talks
 * to a provider directly — the orchestrator lives behind the existing
 * `ai.functions.ts` wrappers that fan out to `/api/ai/generate`.
 */

import type { Highlight, Bookmark, Annotation } from "@/lib/reader-data";

export type ReaderLanguage = "en" | "hi" | "mixed";

export type ReaderAIAction =
  | "explain" | "simplify" | "expand" | "summarize" | "translate"
  | "examples" | "analogies"
  | "formula" | "diagram" | "table"
  | "flashcards" | "mcqs" | "subjective"
  | "revision" | "mindmap"
  | "socratic" | "numerical"
  | "ask";

export type ReaderConceptRef = { id?: string; label: string };

export type ReaderKGContext = {
  concepts: ReaderConceptRef[];
  prerequisites: ReaderConceptRef[];
  related: ReaderConceptRef[];
};

export type ReaderMasterySnapshot = {
  weak_topics: string[];
  strong_topics: string[];
  recent_mistakes: string[];
};

export type ReaderPositionContext = {
  paragraph_index: number | null;
  chapter_id?: string | null;
  scroll_progress?: number;
};

export type ReaderSelectionContext = {
  quote: string;
  prefix?: string | null;
  suffix?: string | null;
  paragraph_index?: number | null;
  surrounding: string[];
};

export type ReaderStudentContext = {
  user_id: string;
  exam?: string | null;
  subject?: string | null;
  language: ReaderLanguage;
  device: "desktop" | "tablet" | "mobile";
  reading_speed_wpm?: number;
};

export type ReaderContext = {
  student: ReaderStudentContext;
  note: { id: string; title: string; chapter?: string | null; topic?: string | null };
  position: ReaderPositionContext;
  selection?: ReaderSelectionContext;
  highlights: Highlight[];
  bookmarks: Bookmark[];
  annotations: Annotation[];
  mastery: ReaderMasterySnapshot;
  knowledge_graph: ReaderKGContext;
  history: ReaderConversationTurn[];
  workflow: { correlation_id: string };
};

export type ReaderCitation = {
  kind: "chapter" | "note" | "concept" | "resource";
  label: string;
  url?: string;
};

export type ReaderResponseKind = "fact" | "explanation" | "suggestion";

export type ReaderConversationTurn = {
  id: string;
  role: "user" | "assistant" | "system";
  action: ReaderAIAction | "system";
  text: string;
  citations?: ReaderCitation[];
  kind?: ReaderResponseKind;
  created_at: string;
  meta?: Record<string, unknown>;
};

export type ReaderAIRequest = {
  action: ReaderAIAction;
  prompt: string;
  language?: ReaderLanguage;
  target_language?: ReaderLanguage;
  socratic?: boolean;
};

export type ReaderAIResult = {
  request_id: string;
  correlation_id: string;
  action: ReaderAIAction;
  text: string;
  citations: ReaderCitation[];
  followups: string[];
  suggestions: string[];
  kind: ReaderResponseKind;
  observability: ReaderObservabilityRecord;
};

export type ReaderObservabilityRecord = {
  started_at: string;
  ended_at: string;
  latency_ms: number;
  streaming_ms: number;
  retries: number;
  model?: string;
  success: boolean;
  error?: string;
};
