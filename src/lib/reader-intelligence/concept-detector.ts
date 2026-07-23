/**
 * Reader Intelligence — heuristic concept detector.
 *
 * Scans a subtree of the reader shell and returns lightweight "concept
 * candidates" (definitions, years, formulae, laws, theorems, scientists,
 * key terms). Purely client-side; no network. Fast enough to run on a
 * debounced interval; never mutates the DOM.
 */

export type ConceptKind =
  | "definition" | "formula" | "year" | "scientist"
  | "law" | "theorem" | "process" | "keyword";

export type ConceptCandidate = {
  id: string;
  kind: ConceptKind;
  term: string;
  hint?: string;
  context: string;   // surrounding sentence, trimmed
};

// Regexes tuned to be conservative & cheap.
const RX_YEAR   = /\b(1[6-9]\d{2}|20\d{2})\b/g;
const RX_LAW    = /\b([A-Z][a-zA-Z]+(?:'s|s')?\s+(?:Law|Principle|Rule|Effect|Equation))\b/g;
const RX_THEO   = /\b([A-Z][a-zA-Z]+(?:'s|s')?\s+(?:Theorem|Theory|Hypothesis|Postulate))\b/g;
const RX_SCI    = /\b(Newton|Einstein|Bohr|Darwin|Mendel|Tesla|Kepler|Galileo|Faraday|Maxwell|Planck|Heisenberg|Curie|Rutherford|Hawking|Boltzmann|Ohm|Ampère|Ampere|Volta|Pasteur|Watson|Crick|Turing|Ramanujan|Bose|Raman|Chandrasekhar)\b/g;
const RX_DEF    = /\b([A-Z][A-Za-z][\w-]{2,40}?)\s+(?:is|are|refers to|means|is defined as)\s+([^.!?\n]{10,180}[.!?])/g;
const RX_FORM   = /(?:^|\s)([A-Za-z][A-Za-z0-9_]*\s*=\s*[^.\n]{2,60})/g;
const RX_PROC   = /\b([A-Z][a-zA-Z]+(?:\s[A-Z][a-zA-Z]+){0,2})\s+(?:Process|Cycle|Reaction|Mechanism|Pathway)\b/g;

function sentenceAround(text: string, idx: number, len: number): string {
  const from = Math.max(0, text.lastIndexOf(".", idx) + 1);
  const to = Math.min(text.length, text.indexOf(".", idx + len));
  return text.slice(from, to === -1 ? text.length : to + 1).trim().slice(0, 220);
}

export function detectConcepts(text: string, max = 24): ConceptCandidate[] {
  const out: ConceptCandidate[] = [];
  const seen = new Set<string>();
  const push = (kind: ConceptKind, term: string, idx: number, len: number, hint?: string) => {
    const key = `${kind}:${term.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({
      id: key.replace(/[^a-z0-9:_-]/g, "-"),
      kind, term, hint,
      context: sentenceAround(text, idx, len),
    });
  };

  const scan = (rx: RegExp, kind: ConceptKind, group = 1) => {
    let m: RegExpExecArray | null;
    while ((m = rx.exec(text)) !== null) {
      const term = m[group]?.trim();
      if (!term) continue;
      push(kind, term, m.index, m[0].length, kind === "definition" ? m[2]?.trim() : undefined);
      if (out.length >= max) break;
    }
  };

  scan(RX_DEF,  "definition", 1);
  scan(RX_LAW,  "law");
  scan(RX_THEO, "theorem");
  scan(RX_SCI,  "scientist");
  scan(RX_PROC, "process");
  scan(RX_FORM, "formula");
  scan(RX_YEAR, "year");

  return out.slice(0, max);
}

export function extractReaderText(root: HTMLElement | null): string {
  if (!root) return "";
  // Pull only text from prose-y elements; skip nav/buttons/inputs.
  const nodes = root.querySelectorAll(
    "p, li, blockquote, h1, h2, h3, h4, .prose *",
  );
  if (!nodes.length) return (root.innerText ?? "").slice(0, 12000);
  let buf = "";
  nodes.forEach((n) => {
    const el = n as HTMLElement;
    if (el.closest("input,textarea,button,[role=button]")) return;
    const t = (el.innerText ?? "").trim();
    if (t.length > 20) buf += t + "\n";
    if (buf.length > 12000) return;
  });
  return buf.slice(0, 12000);
}
