/**
 * Context builder (Prompt 21.3).
 *
 * Converts retrieval results into a token-budgeted, deduped, citation-
 * annotated context block suitable for the AI Provider Layer.
 */
import type { VectorSearchResult } from "@/integrations/vector";

export interface BuildContextOptions {
  maxTokens?: number; // approx (chars / 4)
  citationPrefix?: string;
}

export interface BuiltContext {
  text: string;
  citations: Array<{ ref: string; id: string; source: string }>;
  usedIds: string[];
  approxTokens: number;
}

export function buildContext(
  results: VectorSearchResult[],
  opts: BuildContextOptions = {},
): BuiltContext {
  const { maxTokens = 2000, citationPrefix = "S" } = opts;
  const maxChars = maxTokens * 4;

  const seen = new Set<string>();
  const parts: string[] = [];
  const citations: BuiltContext["citations"] = [];
  const usedIds: string[] = [];
  let chars = 0;

  results.forEach((r, i) => {
    if (seen.has(r.id)) return;
    const ref = `[${citationPrefix}${i + 1}]`;
    const block = `${ref} ${r.text.trim()}`;
    if (chars + block.length > maxChars) return;
    seen.add(r.id);
    parts.push(block);
    citations.push({
      ref,
      id: r.id,
      source:
        r.metadata.documentId ??
        r.metadata.noteId ??
        r.metadata.sourceType ??
        "unknown",
    });
    usedIds.push(r.id);
    chars += block.length + 2;
  });

  return {
    text: parts.join("\n\n"),
    citations,
    usedIds,
    approxTokens: Math.ceil(chars / 4),
  };
}
