/**
 * Note Search — canonical types + incremental keyword index.
 *
 * Universal search across notes, highlights, annotations, bookmarks,
 * flashcards, mind maps, resources, conversations, KG concepts, OCR and
 * PDFs. Semantic + concept lookups delegate to the existing Hybrid
 * Retrieval Engine (`src/lib/retrieval`) — this module does NOT own a
 * second embedding store.
 *
 * The keyword index is a lightweight incremental trigram map kept in
 * memory. It exists for sub-100ms local keyword hits; hybrid mode fuses
 * these with retrieval results at the ranking layer.
 */

export const SEARCH_SOURCES = [
  "note",
  "ai-note",
  "highlight",
  "annotation",
  "bookmark",
  "flashcard",
  "mind-map",
  "resource",
  "conversation",
  "concept",
  "ocr",
  "pdf",
] as const;

export type SearchSource = (typeof SEARCH_SOURCES)[number];

export type IndexedDoc = {
  id: string;                 // globally unique per source: `${source}:${native_id}`
  source: SearchSource;
  native_id: string;
  user_id: string;
  title: string;
  body: string;
  tags?: string[];
  subject_id?: string;
  chapter_id?: string;
  topic?: string;
  concept_ids?: string[];
  origin?: "manual" | "ai" | "reader-selection";
  pinned?: boolean;
  updated_at: string;         // ISO
};

type Posting = { docId: string; tf: number };

function normalize(s: string): string {
  return s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}

function tokens(s: string): string[] {
  const n = normalize(s);
  if (!n) return [];
  return n.split(" ").filter(t => t.length >= 2);
}

function trigrams(token: string): string[] {
  if (token.length <= 3) return [token];
  const out: string[] = [];
  for (let i = 0; i <= token.length - 3; i++) out.push(token.slice(i, i + 3));
  return out;
}

export class SearchIndex {
  private docs = new Map<string, IndexedDoc>();
  private postings = new Map<string, Posting[]>();     // trigram -> postings
  private byToken = new Map<string, Set<string>>();    // token -> docIds

  size(): number { return this.docs.size; }
  get(id: string): IndexedDoc | undefined { return this.docs.get(id); }
  values(): IndexedDoc[] { return [...this.docs.values()]; }

  /** Incrementally upsert. Removes stale grams for the previous doc version. */
  upsert(doc: IndexedDoc): void {
    if (this.docs.has(doc.id)) this.remove(doc.id);
    this.docs.set(doc.id, doc);
    const tokList = tokens(`${doc.title} ${doc.body} ${(doc.tags ?? []).join(" ")}`);
    const tfMap = new Map<string, number>();
    for (const t of tokList) tfMap.set(t, (tfMap.get(t) ?? 0) + 1);
    for (const [tok, tf] of tfMap) {
      const set = this.byToken.get(tok) ?? new Set();
      set.add(doc.id);
      this.byToken.set(tok, set);
      for (const g of trigrams(tok)) {
        const arr = this.postings.get(g) ?? [];
        arr.push({ docId: doc.id, tf });
        this.postings.set(g, arr);
      }
    }
  }

  remove(id: string): void {
    if (!this.docs.delete(id)) return;
    for (const [tok, set] of this.byToken) {
      if (set.delete(id) && set.size === 0) this.byToken.delete(tok);
    }
    for (const [g, arr] of this.postings) {
      const kept = arr.filter(p => p.docId !== id);
      if (kept.length === 0) this.postings.delete(g);
      else this.postings.set(g, kept);
    }
  }

  reset(): void {
    this.docs.clear();
    this.postings.clear();
    this.byToken.clear();
  }

  /** Candidate doc ids with per-token TF for a keyword query. */
  candidates(query: string, limit = 200): Map<string, number> {
    const scores = new Map<string, number>();
    const toks = tokens(query);
    if (toks.length === 0) return scores;
    for (const t of toks) {
      const exact = this.byToken.get(t);
      if (exact) for (const id of exact) scores.set(id, (scores.get(id) ?? 0) + 2);
      for (const g of trigrams(t)) {
        const arr = this.postings.get(g);
        if (!arr) continue;
        for (const p of arr) scores.set(p.docId, (scores.get(p.docId) ?? 0) + Math.min(1, p.tf / 10));
      }
    }
    return new Map([...scores.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit));
  }

  /** Exact-phrase filter (used by "exact phrase" mode). */
  containsPhrase(id: string, phrase: string): boolean {
    const d = this.docs.get(id);
    if (!d) return false;
    return normalize(`${d.title} ${d.body}`).includes(normalize(phrase));
  }
}

export const searchIndex = new SearchIndex();
