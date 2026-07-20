/**
 * Mind Maps — cross-feature context (integration layer).
 *
 * A single canonical shape every surface uses when opening or generating
 * a mind map from elsewhere in Anusandhan. Prevents context loss when
 * jumping Reader ↔ Notes ↔ Flashcards ↔ Mind Map ↔ Quiz.
 *
 * No I/O, no persistence — pure data + serialization helpers.
 */

export type MindMapSourceSurface =
  | "classroom"
  | "reader"
  | "notes"
  | "flashcards"
  | "quiz"
  | "quiz-result"
  | "raman"
  | "concept"
  | "dashboard"
  | "search"
  | "exam-hub"
  | "mock"
  | "planner"
  | "notification"
  | "empty-state";

export interface MindMapContext {
  /** Subject / paper (e.g. "polity"). */
  subject?: string;
  /** Chapter identifier the map is bound to. */
  chapterId?: string;
  chapterTitle?: string;
  /** Concept identifier to focus on / zoom to. */
  conceptId?: string;
  conceptTitle?: string;
  /** Optional exam-hub syllabus topic id. */
  topicId?: string;
  /** Free-form seed text (paragraph, selection, note body, question stem). */
  seed?: string;
  /** Specific node the receiving map should center on. */
  nodeId?: string;
  /** Session id for round-trip continuity. */
  sessionId?: string;
  /** Which surface launched the mind map. */
  sourceSurface?: MindMapSourceSurface;
  /** Extra hints (e.g. weak-branch list) — never used for identity. */
  meta?: Record<string, string | number | boolean>;
}

/**
 * Serialize a `MindMapContext` into TanStack Router search params.
 * Only defined, primitive fields are emitted; `meta` is dropped from URLs
 * so shareable links stay readable.
 */
export function contextToSearch(ctx: MindMapContext): Record<string, string> {
  const out: Record<string, string> = {};
  const put = (k: string, v: string | undefined) => {
    if (v && v.length) out[k] = v;
  };
  put("subject", ctx.subject);
  put("chapterId", ctx.chapterId);
  put("chapterTitle", ctx.chapterTitle);
  put("conceptId", ctx.conceptId);
  put("conceptTitle", ctx.conceptTitle);
  put("topicId", ctx.topicId);
  put("nodeId", ctx.nodeId);
  put("sessionId", ctx.sessionId);
  put("from", ctx.sourceSurface);
  if (ctx.seed) out.seed = ctx.seed.slice(0, 500);
  return out;
}

/**
 * Merge two contexts. `override` wins on conflicting keys. Used when a
 * downstream surface (e.g. Flashcards ← Mind Map node) needs to layer
 * additional context on the upstream one.
 */
export function mergeContext(
  base: MindMapContext | undefined,
  override: MindMapContext | undefined,
): MindMapContext {
  return { ...(base ?? {}), ...(override ?? {}) };
}

/**
 * Stable identity key so downstream code can dedupe (e.g. "which map
 * am I looking for"). Preference order: chapterId → topicId → conceptId.
 */
export function contextKey(ctx: MindMapContext): string | undefined {
  return ctx.chapterId ?? ctx.topicId ?? ctx.conceptId;
}
