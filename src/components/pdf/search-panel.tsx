// Semantic search drawer for the PDF workspace (Phase 4.4, polish pass).
//
// Polish highlights:
// - Stays mounted while closed so query, filters, results, and scroll position
//   survive drawer toggles and page navigation.
// - Debounced incremental search (250ms) with an in-memory LRU cache keyed on
//   query+kinds so repeat searches feel instant and cost 0 embeddings.
// - Client-side re-rank: nudges hits that share the current page's chapter or
//   sit near the current page up when server scores are within ~2%.
// - Keyboard-first: ⌘/Ctrl-K, Esc, Enter, ↑/↓ with auto-scroll into view, Tab
//   respects natural order, focus restored to trigger on close.
// - aria-modal dialog, aria-live status region, motion-safe animations.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  X,
  Loader2,
  Sparkles,
  History,
  BookOpen,
  Sigma,
  BookMarked,
  Lightbulb,
  Image as ImageIcon,
  Table as TableIcon,
  ChevronRight,
  Trash2,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import {
  searchPdf,
  recentPdfSearches,
  clearPdfSearchHistory,
  type SearchHit,
} from "@/lib/pdf-search.functions";
import type { DocIndex } from "@/lib/pdf-index";

const KIND_META: Array<{ id: string; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "paragraph",  label: "Text",        icon: BookOpen },
  { id: "definition", label: "Definitions", icon: BookMarked },
  { id: "formula",    label: "Formulas",    icon: Sigma },
  { id: "example",    label: "Examples",    icon: Lightbulb },
  { id: "diagram",    label: "Diagrams",    icon: ImageIcon },
  { id: "table",      label: "Tables",      icon: TableIcon },
];

type Props = {
  open: boolean;
  onClose: () => void;
  documentId: string | null;
  docIndex: DocIndex | null;
  indexingReady: boolean;
  currentPage: number;
  onJumpToPage: (page: number) => void;
};

type HistoryRow = {
  id: string;
  query: string;
  document_id: string | null;
  result_count: number | null;
  filters: unknown;
  created_at: string;
};

const DEBOUNCE_MS = 250;
const CACHE_LIMIT = 32;

export function SearchPanel({
  open,
  onClose,
  documentId,
  docIndex,
  indexingReady,
  currentPage,
  onJumpToPage,
}: Props) {
  const [query, setQuery] = useState("");
  const [kinds, setKinds] = useState<string[]>([]);
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [focusIdx, setFocusIdx] = useState<number>(-1);
  const [online, setOnline] = useState<boolean>(
    typeof navigator === "undefined" ? true : navigator.onLine,
  );

  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  // LRU-ish cache: Map preserves insertion order → oldest is first key.
  const cacheRef = useRef<Map<string, SearchHit[]>>(new Map());

  // Reset transient result state when a new document opens; keep query text so
  // switching docs and coming back doesn't feel amnesiac.
  useEffect(() => {
    setHits(null);
    setError(null);
    setFocusIdx(-1);
    cacheRef.current.clear();
  }, [documentId]);

  // Online / offline awareness.
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  // Load recent history each time the panel opens.
  useEffect(() => {
    if (!open || !documentId) return;
    void (async () => {
      try {
        const res = (await recentPdfSearches({ data: { documentId, limit: 12 } })) as { history: HistoryRow[] };
        setHistory(res.history ?? []);
      } catch (e) {
        console.warn("[pdf-search] history", e);
      }
    })();
  }, [open, documentId]);

  // Global shortcut: ⌘/Ctrl-K focuses the input when open.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && open) {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Autofocus + focus restore.
  useEffect(() => {
    if (open) {
      restoreFocusRef.current = (document.activeElement as HTMLElement) ?? null;
      const t = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(t);
    } else {
      restoreFocusRef.current?.focus?.();
    }
  }, [open]);

  const cacheKey = useCallback(
    (q: string, k: string[]) => `${q.toLowerCase().trim()}::${[...k].sort().join(",")}`,
    [],
  );

  const rerank = useCallback((rows: SearchHit[]): SearchHit[] => {
    // Preserve strong server ranking, only tie-break within 2% similarity.
    const currentChapter = docIndex?.sections?.find(
      (s) => s.level === 1 && s.page_start != null && s.page_start <= currentPage &&
        (s.page_end == null || s.page_end >= currentPage),
    )?.title;
    return [...rows]
      .map((r, i) => {
        let bonus = 0;
        if (currentChapter && r.chapter_title === currentChapter) bonus += 0.015;
        const dist = Math.abs(r.page - currentPage);
        if (dist <= 3) bonus += 0.01;
        else if (dist <= 10) bonus += 0.004;
        return { r, i, score: r.similarity + bonus };
      })
      .sort((a, b) => b.score - a.score || a.i - b.i)
      .map((x) => x.r);
  }, [currentPage, docIndex]);

  const runSearch = useCallback(async (q: string) => {
    if (!documentId) return;
    const trimmed = q.trim();
    if (trimmed.length < 2) { setHits(null); setError(null); setLoading(false); return; }

    const key = cacheKey(trimmed, kinds);
    const cached = cacheRef.current.get(key);
    if (cached) {
      // Refresh recency in the LRU.
      cacheRef.current.delete(key);
      cacheRef.current.set(key, cached);
      const ranked = rerank(cached);
      setHits(ranked);
      setFocusIdx(ranked.length ? 0 : -1);
      setError(null);
      setLoading(false);
      return;
    }

    if (!online) {
      setError("You appear to be offline. Search needs a connection.");
      setLoading(false);
      return;
    }

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    try {
      const res = (await searchPdf({
        data: {
          documentId,
          query: trimmed,
          limit: 12,
          kinds: kinds.length ? kinds : null,
        },
      })) as { hits: SearchHit[] };
      if (ctrl.signal.aborted) return;
      // Store raw; re-rank on read so it stays fresh as currentPage changes.
      cacheRef.current.set(key, res.hits);
      if (cacheRef.current.size > CACHE_LIMIT) {
        const oldest = cacheRef.current.keys().next().value;
        if (oldest) cacheRef.current.delete(oldest);
      }
      const ranked = rerank(res.hits);
      setHits(ranked);
      setFocusIdx(ranked.length ? 0 : -1);
      // Background history refresh — never blocks UI.
      void recentPdfSearches({ data: { documentId, limit: 12 } })
        .then((h) => setHistory(((h as { history: HistoryRow[] }).history) ?? []))
        .catch(() => {});
    } catch (e) {
      if (ctrl.signal.aborted) return;
      const msg = e instanceof Error ? e.message : "Search failed";
      setError(msg);
      toast.error(msg);
    } finally {
      if (abortRef.current === ctrl) setLoading(false);
    }
  }, [documentId, kinds, online, cacheKey, rerank]);

  // Debounced incremental search as the user types or toggles filters.
  useEffect(() => {
    if (!open) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setHits(null); setError(null); setLoading(false);
      abortRef.current?.abort();
      return;
    }
    debounceRef.current = setTimeout(() => { void runSearch(trimmed); }, DEBOUNCE_MS);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query, kinds, open, runSearch]);

  // Suggestions while typing: TOC section titles that match, plus history.
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 1) return [] as Array<{ kind: "toc" | "history"; label: string; page?: number }>;
    const out: Array<{ kind: "toc" | "history"; label: string; page?: number }> = [];
    for (const s of docIndex?.sections ?? []) {
      if (out.length >= 5) break;
      if (s.title.toLowerCase().includes(q)) {
        out.push({ kind: "toc", label: s.title, page: s.page_start ?? undefined });
      }
    }
    for (const h of history) {
      if (out.length >= 8) break;
      if (h.query.toLowerCase().includes(q) && h.query.toLowerCase() !== q) {
        out.push({ kind: "history", label: h.query });
      }
    }
    return out;
  }, [query, docIndex, history]);

  // Scroll the focused hit into view when navigating with the keyboard.
  useEffect(() => {
    if (focusIdx < 0 || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`[data-hit-idx="${focusIdx}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [focusIdx]);

  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Escape") { onClose(); return; }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (focusIdx >= 0 && hits && hits[focusIdx]) {
        onJumpToPage(hits[focusIdx].page);
        onClose();
      } else if (query.trim().length >= 2) {
        void runSearch(query);
      }
      return;
    }
    if (!hits || hits.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setFocusIdx((i) => Math.min(hits.length - 1, i + 1)); }
    if (e.key === "ArrowUp")   { e.preventDefault(); setFocusIdx((i) => Math.max(0, i - 1)); }
    if (e.key === "Home")      { e.preventDefault(); setFocusIdx(0); }
    if (e.key === "End")       { e.preventDefault(); setFocusIdx(hits.length - 1); }
  }, [focusIdx, hits, query, onJumpToPage, onClose, runSearch]);

  const clearHistory = async () => {
    if (!documentId) return;
    try {
      await clearPdfSearchHistory({ data: { documentId } });
      setHistory([]);
      toast.success("Search history cleared");
    } catch {
      toast.error("Couldn't clear history");
    }
  };

  // Kept mounted so state persists; visibility is toggled with hidden/pointer.
  const shellHidden = !open;

  return (
    <div aria-hidden={shellHidden} className={shellHidden ? "pointer-events-none" : ""}>
      {/* Scrim */}
      <button
        aria-label="Close search"
        tabIndex={shellHidden ? -1 : 0}
        onClick={onClose}
        className={`fixed inset-0 z-30 bg-black/30 backdrop-blur-sm transition-opacity motion-safe:duration-200 ${
          shellHidden ? "opacity-0 pointer-events-none" : "opacity-100"
        }`}
      />

      {/* Drawer */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Semantic search"
        className={`fixed inset-x-0 bottom-0 z-40 flex h-[92dvh] flex-col overflow-hidden rounded-t-2xl border bg-background shadow-2xl transition-transform motion-safe:duration-300 sm:inset-y-0 sm:right-0 sm:left-auto sm:h-full sm:w-[min(28rem,92vw)] sm:rounded-none sm:border-l ${
          shellHidden
            ? "translate-y-full sm:translate-y-0 sm:translate-x-full"
            : "translate-y-0 sm:translate-x-0"
        }`}
      >
        {/* Header */}
        <div className="border-b p-3">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-primary/25 to-primary/5">
              <Sparkles className="h-4 w-4 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold leading-none">Ask the document</div>
              <div className="mt-1 truncate text-[11px] text-muted-foreground">
                Natural language · semantic search · citations
              </div>
            </div>
            <button
              onClick={onClose}
              tabIndex={shellHidden ? -1 : 0}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              aria-label="Close search"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex items-center gap-2 rounded-xl border bg-card px-3 py-2 transition focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/20">
            {loading ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
            ) : !online ? (
              <WifiOff className="h-4 w-4 shrink-0 text-muted-foreground" aria-label="Offline" />
            ) : (
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            )}
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
              tabIndex={shellHidden ? -1 : 0}
              placeholder={
                !indexingReady
                  ? "Preparing the document for search…"
                  : "e.g. Where is Newton's second law explained?"
              }
              disabled={!indexingReady}
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground disabled:opacity-60"
              aria-label="Search the document"
              aria-controls="pdf-search-results"
              aria-activedescendant={focusIdx >= 0 ? `pdf-hit-${focusIdx}` : undefined}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
            />
            {query && (
              <button
                onClick={() => { setQuery(""); setHits(null); inputRef.current?.focus(); }}
                className="text-xs text-muted-foreground transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded px-1"
                aria-label="Clear query"
                tabIndex={shellHidden ? -1 : 0}
              >
                clear
              </button>
            )}
            <kbd className="hidden rounded border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground sm:inline">
              ⌘K
            </kbd>
          </div>

          {/* Kind filter chips */}
          <div className="mt-3 -mx-1 flex flex-wrap gap-1 px-1" role="group" aria-label="Filter by result type">
            {KIND_META.map((k) => {
              const on = kinds.includes(k.id);
              const Icon = k.icon;
              return (
                <button
                  key={k.id}
                  onClick={() => {
                    setKinds((prev) => on ? prev.filter((x) => x !== k.id) : [...prev, k.id]);
                  }}
                  aria-pressed={on}
                  tabIndex={shellHidden ? -1 : 0}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                    on
                      ? "border-primary/50 bg-primary/10 text-primary"
                      : "text-muted-foreground hover:border-primary/30 hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3 w-3" /> {k.label}
                </button>
              );
            })}
            {kinds.length > 0 && (
              <button
                onClick={() => setKinds([])}
                tabIndex={shellHidden ? -1 : 0}
                className="ml-auto rounded-full px-2 py-1 text-[11px] text-muted-foreground transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {/* Screen-reader live status */}
          <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {loading
              ? "Searching…"
              : hits
                ? `${hits.length} result${hits.length === 1 ? "" : "s"} for ${query}`
                : ""}
          </div>

          {/* Suggestions while typing, no results yet */}
          {!hits && !loading && suggestions.length > 0 && (
            <ul className="px-2 py-2">
              {suggestions.map((s, i) => (
                <li key={`${s.kind}-${i}-${s.label}`}>
                  <button
                    onClick={() => {
                      if (s.kind === "toc" && s.page) { onJumpToPage(s.page); onClose(); return; }
                      setQuery(s.label);
                      void runSearch(s.label);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                  >
                    {s.kind === "toc" ? <BookOpen className="h-3.5 w-3.5 text-primary" /> : <History className="h-3.5 w-3.5 text-muted-foreground" />}
                    <span className="min-w-0 flex-1 truncate">{s.label}</span>
                    {s.page && <span className="text-[11px] tabular-nums text-muted-foreground">p.{s.page}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* Loading skeletons */}
          {loading && (!hits || hits.length === 0) && (
            <ul className="p-2" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <li key={i} className="mb-2 rounded-xl border bg-card p-3">
                  <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
                  <div className="mt-2 h-3 w-full animate-pulse rounded bg-muted" />
                  <div className="mt-1.5 h-3 w-11/12 animate-pulse rounded bg-muted" />
                  <div className="mt-1.5 h-3 w-2/3 animate-pulse rounded bg-muted" />
                </li>
              ))}
            </ul>
          )}

          {/* Idle state — recent + starter queries */}
          {!hits && !loading && suggestions.length === 0 && (
            <div className="p-3">
              <div className="mb-2 flex items-center justify-between px-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                <span>Try asking</span>
              </div>
              <ul className="grid gap-1.5">
                {STARTER_QUERIES.map((q) => (
                  <li key={q}>
                    <button
                      onClick={() => { setQuery(q); void runSearch(q); }}
                      className="flex w-full items-center justify-between rounded-lg border bg-card px-3 py-2 text-left text-sm transition hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    >
                      <span className="min-w-0 truncate">{q}</span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    </button>
                  </li>
                ))}
              </ul>

              {history.length > 0 && (
                <>
                  <div className="mt-4 mb-2 flex items-center justify-between px-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    <span className="inline-flex items-center gap-1"><History className="h-3 w-3" /> Recent</span>
                    <button onClick={clearHistory} className="inline-flex items-center gap-1 text-[11px] normal-case tracking-normal text-muted-foreground transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded px-1">
                      <Trash2 className="h-3 w-3" /> Clear
                    </button>
                  </div>
                  <ul className="grid gap-1">
                    {history.map((h) => (
                      <li key={h.id}>
                        <button
                          onClick={() => { setQuery(h.query); void runSearch(h.query); }}
                          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                        >
                          <History className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="min-w-0 flex-1 truncate">{h.query}</span>
                          {h.result_count != null && (
                            <span className="text-[11px] tabular-nums text-muted-foreground">{h.result_count}</span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}

          {/* Results */}
          {hits && hits.length > 0 && (
            <ul id="pdf-search-results" ref={listRef} className="p-2" role="listbox" aria-label="Search results">
              {hits.map((h, i) => (
                <li key={h.id}>
                  <button
                    id={`pdf-hit-${i}`}
                    data-hit-idx={i}
                    role="option"
                    aria-selected={i === focusIdx}
                    onMouseEnter={() => setFocusIdx(i)}
                    onClick={() => { onJumpToPage(h.page); onClose(); }}
                    className={`w-full rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                      i === focusIdx ? "border-primary/50 bg-primary/5" : "bg-card hover:border-primary/30 hover:bg-primary/5"
                    } ${i > 0 ? "mt-2" : ""}`}
                  >
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                      <KindBadge kind={h.kind} />
                      {h.chapter_title && (
                        <span className="min-w-0 truncate">{h.chapter_title}</span>
                      )}
                      <span className="ml-auto shrink-0 tabular-nums">
                        p.{h.page}{h.page_end && h.page_end !== h.page ? `–${h.page_end}` : ""}
                        {" · "}
                        {(h.similarity * 100).toFixed(0)}% match
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-snug text-foreground">
                      <Highlight text={snippetAround(h.text, query, 260)} query={query} />
                    </p>
                    <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                      Jump to page {h.page} <ChevronRight className="h-3 w-3" />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* Empty state after search */}
          {hits && hits.length === 0 && !loading && (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No matches for <span className="font-medium text-foreground">"{query}"</span>.
              <div className="mt-1 text-xs">Try rephrasing, or turn off filters.</div>
            </div>
          )}

          {/* Offline banner */}
          {!online && (
            <div className="mx-3 my-3 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-700 dark:text-amber-300">
              <WifiOff className="h-3.5 w-3.5" />
              You're offline. Cached searches still work; new queries will retry when you're back.
            </div>
          )}

          {error && (
            <div className="mx-3 my-3 flex items-start justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
              <span className="min-w-0 flex-1">{error}</span>
              <button
                onClick={() => void runSearch(query)}
                className="shrink-0 rounded border border-destructive/40 px-2 py-0.5 font-medium hover:bg-destructive/10"
              >
                Retry
              </button>
            </div>
          )}
        </div>

        <div className="border-t px-3 py-2 text-[11px] text-muted-foreground">
          <span>Currently on p.{currentPage}</span>
          <span className="mx-2">·</span>
          <span className="hidden sm:inline">↑↓ navigate · Enter open · Esc close</span>
          <span className="sm:hidden">Tap a result to jump</span>
        </div>
      </div>
    </div>
  );
}

const STARTER_QUERIES = [
  "Where is this topic explained?",
  "List every important definition",
  "Explain every formula related to energy",
  "Show every worked example in the document",
  "Summarize this chapter",
  "Which pages contain derivations?",
];

function KindBadge({ kind }: { kind: string }) {
  const meta = KIND_META.find((k) => k.id === kind) ?? KIND_META[0];
  const Icon = meta.icon;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-0.5 font-medium">
      <Icon className="h-3 w-3" /> {meta.label}
    </span>
  );
}

// Return a window around the first query-token match so snippets stay relevant
// even in long chunks. Falls back to leading text when no token is present.
function snippetAround(text: string, query: string, width: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= width) return clean;
  const tokens = query.trim().toLowerCase().split(/\s+/).filter((t) => t.length > 2);
  let hit = -1;
  const lower = clean.toLowerCase();
  for (const t of tokens) {
    const idx = lower.indexOf(t);
    if (idx >= 0) { hit = idx; break; }
  }
  if (hit < 0) return `${clean.slice(0, width - 1).trim()}…`;
  const start = Math.max(0, hit - Math.floor(width / 3));
  const end = Math.min(clean.length, start + width);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < clean.length ? "…" : "";
  return `${prefix}${clean.slice(start, end).trim()}${suffix}`;
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (q.length < 2) return <>{text}</>;
  const tokens = Array.from(new Set(q.toLowerCase().split(/\s+/).filter((t) => t.length > 2))).slice(0, 6);
  if (tokens.length === 0) return <>{text}</>;
  const pattern = new RegExp(`(${tokens.map(escapeRegex).join("|")})`, "ig");
  const parts = text.split(pattern);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="rounded bg-yellow-200/60 px-0.5 text-foreground dark:bg-yellow-500/30">
            {p}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
