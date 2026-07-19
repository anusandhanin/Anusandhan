/**
 * Knowledge Intelligence — classifies infographic content into learning
 * primitives (definitions, formulas, processes…) so the UI can mark them
 * visually and downstream generators (flashcards, quiz, revision sheet)
 * can target the right chunks.
 *
 * Pure functions only. The classifier is intentionally deterministic and
 * lexical here; an AI-powered variant can be plugged in behind the same
 * interface later.
 */

export type KnowledgeKind =
  | "definition"
  | "formula"
  | "process"
  | "comparison"
  | "timeline"
  | "example"
  | "exception"
  | "exam-trick"
  | "common-mistake"
  | "faq";

export interface KnowledgeChunk {
  /** Block/section id inside the infographic. */
  refId: string;
  text: string;
  kind: KnowledgeKind;
  score: number;
}

const RULES: Array<{ kind: KnowledgeKind; test: RegExp }> = [
  { kind: "definition", test: /\b(is defined as|refers to|means that|is a|are a)\b/i },
  { kind: "formula", test: /=|\\frac|\\sum|∑|√|\bmol\b|\bN\/m\b/ },
  { kind: "process", test: /\b(step|stage|phase|first|next|then|finally)\b/i },
  { kind: "comparison", test: /\b(vs\.?|versus|compared with|whereas|while)\b/i },
  { kind: "timeline", test: /\b(19|20)\d{2}\b|\bbc\b|\bad\b|\bcentury\b/i },
  { kind: "example", test: /\b(for example|e\.g\.|such as|instance)\b/i },
  { kind: "exception", test: /\b(except|exception|however|but not)\b/i },
  { kind: "exam-trick", test: /\b(trick|shortcut|mnemonic|remember)\b/i },
  { kind: "common-mistake", test: /\b(mistake|confused|common error|pitfall)\b/i },
  { kind: "faq", test: /\?$/ },
];

export function classifyChunk(refId: string, text: string): KnowledgeChunk | null {
  const clean = text.trim();
  if (!clean) return null;
  for (const rule of RULES) {
    if (rule.test.test(clean)) {
      return { refId, text: clean, kind: rule.kind, score: 0.75 };
    }
  }
  return null;
}

export function classifyAll(items: Array<{ refId: string; text: string }>): KnowledgeChunk[] {
  return items
    .map(({ refId, text }) => classifyChunk(refId, text))
    .filter((x): x is KnowledgeChunk => x !== null);
}

export function groupByKind(chunks: KnowledgeChunk[]): Record<KnowledgeKind, KnowledgeChunk[]> {
  const out = {} as Record<KnowledgeKind, KnowledgeChunk[]>;
  for (const c of chunks) {
    (out[c.kind] ||= []).push(c);
  }
  return out;
}

export const KNOWLEDGE_LABEL: Record<KnowledgeKind, string> = {
  definition: "Definition",
  formula: "Formula",
  process: "Process",
  comparison: "Comparison",
  timeline: "Timeline",
  example: "Example",
  exception: "Exception",
  "exam-trick": "Exam Trick",
  "common-mistake": "Common Mistake",
  faq: "FAQ",
};
