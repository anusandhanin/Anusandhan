// Intelligent merge utilities for continuation and targeted regeneration.
// Pure functions — safe to unit-test.

import { recordMerge } from "./recovery.server";

/** Merge a continuation chunk onto prior text without duplicating overlap. */
export function mergeContinuation(prior: string, cont: string): string {
  if (!prior) return cont;
  if (!cont) return prior;
  const trimmed = cont.replace(/^\s+/, "");
  // Find the largest suffix of `prior` that is a prefix of `cont`.
  const max = Math.min(prior.length, trimmed.length, 400);
  let overlap = 0;
  for (let n = max; n > 20; n--) {
    if (prior.endsWith(trimmed.slice(0, n))) { overlap = n; break; }
  }
  const glue = overlap > 0 ? "" : (prior.endsWith("\n") || trimmed.startsWith("\n") ? "" : " ");
  recordMerge();
  return prior + glue + trimmed.slice(overlap);
}

/** Detect an obvious truncation in a text response (open code fence, unclosed
 *  LaTeX/HTML/JSON, trailing partial sentence). Best-effort. */
export function looksTruncated(text: string): boolean {
  if (!text || text.length < 40) return false;
  const fenceCount = (text.match(/```/g) ?? []).length;
  if (fenceCount % 2 === 1) return true;
  const dollarCount = (text.match(/\$\$/g) ?? []).length;
  if (dollarCount % 2 === 1) return true;
  // Unclosed <svg>...
  if (/<svg[\s\S]*$/.test(text) && !/<\/svg>\s*$/.test(text)) return true;
  const last = text.trimEnd().slice(-1);
  const softEnd = /[.!?」）)"'\]\}>》]/.test(last) || /```\s*$/.test(text.trimEnd());
  return !softEnd;
}

/** Replace items at given indices in a list without changing order. */
export function replaceAt<T>(list: T[], patches: Array<{ index: number; value: T }>): T[] {
  const out = list.slice();
  for (const p of patches) if (p.index >= 0 && p.index < out.length) out[p.index] = p.value;
  recordMerge();
  return out;
}
