/**
 * Reader AI Citations.
 *
 * Derives citations from the ReaderContext + response text. No fabrication:
 * every citation points at real state the student can navigate to (the
 * current chapter, current note, or a KG concept already on the page).
 */

import type { ReaderContext, ReaderCitation, ReaderResponseKind } from "./reader-ai-types";

export function buildReaderCitations(ctx: ReaderContext, text: string): ReaderCitation[] {
  const out: ReaderCitation[] = [];
  out.push({ kind: "note", label: ctx.note.title });
  if (ctx.note.chapter) out.push({ kind: "chapter", label: ctx.note.chapter });
  const lower = text.toLowerCase();
  for (const c of ctx.knowledge_graph.concepts) {
    if (c.label && lower.includes(c.label.toLowerCase())) {
      out.push({ kind: "concept", label: c.label });
    }
  }
  return out.slice(0, 6);
}

const SUGGESTION_MARKERS = [
  "suggest", "you should", "consider ", "try ", "next step",
];
const FACT_MARKERS = [
  "is defined as", "equals ", "formula:", "definition:",
];

export function classifyResponseKind(text: string): ReaderResponseKind {
  const lower = text.toLowerCase();
  if (SUGGESTION_MARKERS.some((m) => lower.includes(m))) return "suggestion";
  if (FACT_MARKERS.some((m) => lower.includes(m))) return "fact";
  return "explanation";
}
