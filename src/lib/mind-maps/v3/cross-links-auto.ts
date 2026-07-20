/**
 * Mind Maps V3 — auto cross-link derivation.
 *
 * Deterministic keyword-overlap heuristic used by Knowledge Graph mode
 * when the map has no explicit cross-links yet. Pure function — safe to
 * call every render (also memoized by the caller).
 */
import type { CrossLink, EdgeLabel } from "./types";

export interface CrossLinkableNode {
  id: string;
  title: string;
  parentId: string | null;
}

const STOPWORDS = new Set([
  "the","a","an","of","and","or","for","to","in","on","by","with","from",
  "is","are","be","was","were","this","that","these","those","it","its",
  "as","at","into","over","under","between","about","how","why","what",
  "core","main","new","node","key","topic","concept","example","examples",
  "formula","formulas","definition","definitions","principle","principles",
]);

function tokens(title: string): string[] {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 4 && !STOPWORDS.has(t));
}

/** Choose a plausible label from the closed vocabulary based on the
 *  title tokens. Deterministic — no AI call. */
function pickLabel(a: string, b: string): EdgeLabel {
  const s = (a + " " + b).toLowerCase();
  if (/prereq|require|need/.test(s)) return "prerequisite for";
  if (/cause|lead|result/.test(s)) return "leads to";
  if (/derive|from|based/.test(s)) return "derived from";
  if (/vs|versus|opposite|contrast/.test(s)) return "opposite of";
  if (/pyq|exam|question/.test(s)) return "appears in PYQs with";
  return "compared with";
}

/** Emit up to `limit` deterministic cross-links between nodes that share
 *  at least `minOverlap` tokens and are NOT in a parent/child relation. */
export function deriveAutoCrossLinks(
  nodes: CrossLinkableNode[],
  opts: { limit?: number; minOverlap?: number } = {},
): CrossLink[] {
  const limit = opts.limit ?? 14;
  const minOverlap = opts.minOverlap ?? 2;
  const tok = nodes.map((n) => ({ n, t: new Set(tokens(n.title)) }));
  const out: CrossLink[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < tok.length; i++) {
    for (let j = i + 1; j < tok.length; j++) {
      const a = tok[i], b = tok[j];
      if (a.n.parentId === b.n.id || b.n.parentId === a.n.id) continue;
      let overlap = 0;
      for (const w of a.t) if (b.t.has(w)) overlap += 1;
      if (overlap < minOverlap) continue;
      const k = a.n.id + "→" + b.n.id;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({
        from: a.n.id,
        to: b.n.id,
        label: pickLabel(a.n.title, b.n.title),
        createdAt: 0,
      });
      if (out.length >= limit) return out;
    }
  }
  return out;
}
