/**
 * Knowledge intelligence. Lightweight, deterministic extractors surface
 * concepts, definitions, formulas, processes, timelines, comparisons,
 * relationships, prerequisites, and exam topics from note text. A
 * later phase can replace these with a model call — the shape stays the
 * same, so consumers don't rewrite.
 */

export type KnowledgeKind =
  | "concept" | "definition" | "formula" | "process"
  | "timeline" | "comparison" | "relationship"
  | "prerequisite" | "exam-topic";

export interface KnowledgeEntity {
  kind: KnowledgeKind;
  text: string;
  span: { start: number; end: number };
  confidence: number;
}

const DEFINITION_RE = /\b([A-Z][A-Za-z0-9\- ]{2,40})\s+(is|are|means|refers to|is defined as)\s+([^.]{5,160})\./g;
const FORMULA_RE = /(\b[A-Za-z][A-Za-z0-9_]*\s*=\s*[^\n=]{2,120})/g;
const PROCESS_RE = /\b(step\s*\d+|first|second|third|then|finally|next)\b/gi;
const TIMELINE_RE = /\b(1[6-9]\d\d|20\d\d)\b/g;
const COMPARISON_RE = /\b([A-Z][A-Za-z ]{2,30})\s+(vs\.?|versus|compared to)\s+([A-Z][A-Za-z ]{2,30})/g;

export function analyze(text: string): KnowledgeEntity[] {
  const out: KnowledgeEntity[] = [];
  const push = (kind: KnowledgeKind, m: RegExpExecArray, confidence: number) => {
    out.push({ kind, text: m[0], span: { start: m.index, end: m.index + m[0].length }, confidence });
  };

  let m: RegExpExecArray | null;
  DEFINITION_RE.lastIndex = 0;
  while ((m = DEFINITION_RE.exec(text))) push("definition", m, 0.75);
  FORMULA_RE.lastIndex = 0;
  while ((m = FORMULA_RE.exec(text))) push("formula", m, 0.9);
  PROCESS_RE.lastIndex = 0;
  while ((m = PROCESS_RE.exec(text))) push("process", m, 0.55);
  TIMELINE_RE.lastIndex = 0;
  while ((m = TIMELINE_RE.exec(text))) push("timeline", m, 0.7);
  COMPARISON_RE.lastIndex = 0;
  while ((m = COMPARISON_RE.exec(text))) push("comparison", m, 0.85);

  return out.sort((a, b) => a.span.start - b.span.start);
}

/** Convenience — group extracted entities for Learning Memory linking. */
export function groupByKind(entities: KnowledgeEntity[]): Record<KnowledgeKind, KnowledgeEntity[]> {
  const base: Record<KnowledgeKind, KnowledgeEntity[]> = {
    concept: [], definition: [], formula: [], process: [],
    timeline: [], comparison: [], relationship: [],
    prerequisite: [], "exam-topic": [],
  };
  for (const e of entities) base[e.kind].push(e);
  return base;
}
