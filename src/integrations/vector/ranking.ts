/**
 * Similarity + keyword scoring primitives (Prompt 21.3).
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

/** Bag-of-words overlap normalized to [0,1]. */
export function keywordScore(query: string, text: string): number {
  const q = new Set(tokenize(query));
  if (q.size === 0) return 0;
  const t = tokenize(text);
  if (t.length === 0) return 0;
  let hits = 0;
  for (const tok of t) if (q.has(tok)) hits++;
  return Math.min(1, hits / (t.length * 0.5 + q.size));
}

/** Fraction of provided metadata filter keys that match. */
export function metadataScore(
  filter: Record<string, unknown> | undefined,
  metadata: Record<string, unknown>,
): number {
  if (!filter) return 0;
  const keys = Object.keys(filter);
  if (keys.length === 0) return 0;
  let matches = 0;
  for (const k of keys) {
    if (metadata[k] !== undefined && metadata[k] === filter[k]) matches++;
  }
  return matches / keys.length;
}
