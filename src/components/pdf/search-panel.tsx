// Semantic search drawer for the PDF workspace (Phase 4.4).
//
// - Natural-language input with instant suggestions from TOC + recent history.
// - Filter chips for chunk kind (formula / definition / example / diagram /
//   table) so students can zero-in on the passage type they want.
// - Highlighted snippets, page + chapter citations, click-to-jump navigation.
// - Full keyboard nav: ↑ ↓ Enter Esc, and ⌘/Ctrl-K to focus the input.
// - Mobile-first: full-height drawer on small screens, side panel on desktop.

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
  { id: "paragraph", label: "Text",       icon: BookOpen },
  { id: "definition", label: "Definitions", icon: BookMarked },
  { id: "formula",   label: "Formulas",  icon: Sigma },
  { id: "example",   label: "Examples",  icon: Lightbulb },
  { id: "diagram",   label: "Diagrams",  icon: ImageIcon },
  { id: "table",     label: "Tables",    icon: TableIcon },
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
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Reset when a new document opens.
  useEffect(() => { setQuery(""); setHits(null); setError(null); }, [documentId]);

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

  // Global shortcut: ⌘/Ctrl-K focuses the input.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Autofocus when opened.
  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 40); }, [open]);

  const runSearch = useCallback(async (q: string) => {
    if (!documentId) return;
    const trimmed = q.trim();
    if (trimmed.length < 2) { setHits(null); setError(null); return; }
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
      setHits(res.hits);
      setFocusIdx(res.hits.length ? 0 : -1);
      // Refresh history in the background.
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
  }, [documentId, kinds]);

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

  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Escape") { onClose(); return; }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (focusIdx >= 0 && hits && hits[focusIdx]) {
        onJumpToPage(hits[focusIdx].page);
        onClose();
      } else {
        void runSearch(query);
      }
      return;
    }
    if (!hits || hits.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setFocusIdx((i) => Math.min(hits.length - 1, i + 1)); }
    if (e.key === "ArrowUp")   { e.preventDefault(); setFocusIdx((i) => Math.max(0, i - 1)); }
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

  if (!open) return null;

  return (
    <>
      {/* Scrim */}
      <button
        aria-label="Close search"
        onClick={onClose}
        className="fixed inset-0 z-30 bg-black/30 backdrop-blur-sm motion-safe:animate-in motion-safe:fade-in"
      />

      {/* Drawer */}
      <div
        role="dialog"
        aria-label="Semantic search"
        className="fixed inset-x-0 bottom-0 z-40 flex h-[92vh] flex-col overflow-hidden rounded-t-2xl border bg-background shadow-2xl motion-safe:animate-in motion-safe:slide-in-from-bottom sm:inset-y-0 sm:right-0 sm:left-auto sm:h-full sm:w-[min(28rem,92vw)] sm:rounded-none sm:border-l sm:motion-safe:slide-in-from-right"
      >
        {/* Header */}
        <div className="border-b p-3">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-primary/25 to-primary/5">
              <Sparkles className="h-4 w-4 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold leading-none">Ask the document</div>
              <div className="mt-1 truncate text-[11px] text-muted-foreground">
                Natural language · semantic search · citations
              </div>
            </div>
            <button
              onClick={onClose}
              className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/50"
              aria-label="Close search"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex items-center gap-2 rounded-xl border bg-card px-3 py-2 focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/20">
            {loading ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
            ) : (
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            )}
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={
                indexingReady
                  ? "e.g. Where is Newton's second law explained?"
                  : "Preparing the document for search…"
              }
              disabled={!indexingReady}
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground disabled:opacity-60"
              aria-label="Search the document"
            />
            {query && (
              <button
                onClick={() => { setQuery(""); setHits(null); inputRef.current?.focus(); }}
                className="text-xs text-muted-foreground hover:text-foreground"
                aria-label="Clear query"
              >
                clear
              </button>
            )}
            <kbd className="hidden rounded border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground sm:inline">
              ⌘K
            </kbd>
          </div>

          {/* Kind filter chips */}
          <div className="mt-3 -mx-1 flex flex-wrap gap-1 px-1">
            {KIND_META.map((k) => {
              const on = kinds.includes(k.id);
              const Icon = k.icon;
              return (
                <button
                  key={k.id}
                  onClick={() => {
                    setKinds((prev) => on ? prev.filter((x) => x !== k.id) : [...prev, k.id]);
                  }}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition focus-visible:ring-2 focus-visible:ring-primary/40 ${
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
                className="ml-auto rounded-full px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* Suggestions while typing, no results yet */}
          {!hits && suggestions.length > 0 && (
            <ul className="px-2 py-2">
              {suggestions.map((s, i) => (
                <li key={`${s.kind}-${i}-${s.label}`}>
                  <button
                    onClick={() => {
                      if (s.kind === "toc" && s.page) { onJumpToPage(s.page); onClose(); return; }
                      setQuery(s.label);
                      void runSearch(s.label);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-muted"
                  >
                    {s.kind === "toc" ? <BookOpen className="h-3.5 w-3.5 text-primary" /> : <History className="h-3.5 w-3.5 text-muted-foreground" />}
                    <span className="min-w-0 flex-1 truncate">{s.label}</span>
                    {s.page && <span className="text-[11px] tabular-nums text-muted-foreground">p.{s.page}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* Idle state — recent + starter queries */}
          {!hits && suggestions.length === 0 && !loading && (
            <div className="p-3">
              <div className="mb-2 flex items-center justify-between px-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                <span>Try asking</span>
              </div>
              <ul className="grid gap-1.5">
                {STARTER_QUERIES.map((q) => (
                  <li key={q}>
                    <button
                      onClick={() => { setQuery(q); void runSearch(q); }}
                      className="flex w-full items-center justify-between rounded-lg border bg-card px-3 py-2 text-left text-sm transition hover:border-primary/40 hover:bg-primary/5"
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
                    <button onClick={clearHistory} className="inline-flex items-center gap-1 text-[11px] normal-case tracking-normal text-muted-foreground hover:text-foreground">
                      <Trash2 className="h-3 w-3" /> Clear
                    </button>
                  </div>
                  <ul className="grid gap-1">
                    {history.map((h) => (
                      <li key={h.id}>
                        <button
                          onClick={() => { setQuery(h.query); void runSearch(h.query); }}
                          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted"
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
            <ul className="p-2">
              {hits.map((h, i) => (
                <li key={h.id}>
                  <button
                    onMouseEnter={() => setFocusIdx(i)}
                    onClick={() => { onJumpToPage(h.page); onClose(); }}
                    className={`w-full rounded-xl border p-3 text-left transition focus-visible:ring-2 focus-visible:ring-primary/40 ${
                      i === focusIdx ? "border-primary/50 bg-primary/5" : "bg-card hover:border-primary/30 hover:bg-primary/5"
                    }`}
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
                      <Highlight text={truncate(h.text, 280)} query={query} />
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
              No matches. Try rephrasing, or turn off filters.
            </div>
          )}

          {error && (
            <div className="mx-3 my-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
              {error}
            </div>
          )}
        </div>

        <div className="border-t px-3 py-2 text-[11px] text-muted-foreground">
          <span>Currently on p.{currentPage}</span>
          <span className="mx-2">·</span>
          <span>↑↓ to navigate · Enter to open · Esc to close</span>
        </div>
      </div>
    </>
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

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1).trim()}…` : s;
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (q.length < 2) return <>{text}</>;
  const tokens = Array.from(new Set(q.split(/\s+/).filter((t) => t.length > 2))).slice(0, 6);
  if (tokens.length === 0) return <>{text}</>;
  const pattern = new RegExp(`(${tokens.map(escapeRegex).join("|")})`, "ig");
  const parts = text.split(pattern);
  return (
    <>
      {parts.map((p, i) =>
        pattern.test(p) ? (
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
