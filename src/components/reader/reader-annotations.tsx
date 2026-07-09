// Reader Workspace UI — selection toolbar + highlight overlay + side tabs.
//
// All annotation surfaces render inside the existing reader route. Highlights
// are re-applied to the rendered article by walking each paragraph and
// wrapping quote matches with a <mark> element (Range API, no re-render of
// the markdown tree).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark, BookmarkPlus, Highlighter, Pin, PinOff, Sparkles, StickyNote,
  Trash2, X, Loader2, Wand2, ListChecks, BookOpen, FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import {
  HIGHLIGHT_COLORS, HighlightColor,
  useHighlights, useCreateHighlight, useDeleteHighlight,
  useBookmarks, useCreateBookmark, useDeleteBookmark, useToggleBookmarkPin,
  useAnnotations, useUpsertAnnotation, useDeleteAnnotation,
  publishReaderEvent, type Highlight, type Bookmark as BookmarkRow,
  type Annotation,
} from "@/lib/reader-data";
import {
  explainQuestion, generateNotes, generateFlashcards, generateQuiz,
} from "@/lib/ai.functions";

/* ============================================================ */
/*  Highlight overlay                                            */
/* ============================================================ */

/** Wraps every stored highlight's quote inside its paragraph with a <mark>.
 *  Idempotent: previous marks are cleared before each pass. Runs after
 *  the article DOM changes or the highlights list changes. */
export function HighlightOverlay({
  containerId, highlights, onClickHighlight,
}: {
  containerId: string;
  highlights: Highlight[];
  onClickHighlight?: (id: string) => void;
}) {
  useEffect(() => {
    const root = document.getElementById(containerId);
    if (!root) return;

    // Clear existing marks first.
    root.querySelectorAll("mark[data-hid]").forEach((el) => {
      const parent = el.parentNode;
      if (!parent) return;
      while (el.firstChild) parent.insertBefore(el.firstChild, el);
      parent.removeChild(el);
      parent.normalize();
    });

    const paragraphs = collectParagraphs(root);
    for (const h of highlights) {
      const idx = clampIdx(h.paragraph_index ?? -1, paragraphs.length);
      const target = idx >= 0 ? paragraphs[idx] : null;
      const searchIn: Element[] = target ? [target] : paragraphs;
      for (const el of searchIn) {
        if (wrapFirstMatch(el, h.quote, h.color, h.id)) break;
      }
    }

    // Click handler for the marks — delegated.
    const handler = (e: Event) => {
      const t = e.target as HTMLElement;
      const m = t.closest("mark[data-hid]") as HTMLElement | null;
      if (m?.dataset.hid && onClickHighlight) onClickHighlight(m.dataset.hid);
    };
    root.addEventListener("click", handler);
    return () => root.removeEventListener("click", handler);
  }, [containerId, highlights, onClickHighlight]);

  return null;
}

function collectParagraphs(root: HTMLElement): HTMLElement[] {
  return Array.from(
    root.querySelectorAll<HTMLElement>("p, li, h1, h2, h3, h4, blockquote, pre, td"),
  );
}

function clampIdx(i: number, len: number) {
  if (i < 0 || i >= len) return -1;
  return i;
}

function wrapFirstMatch(
  el: Element, quote: string, color: HighlightColor, hid: string,
): boolean {
  const q = quote.trim();
  if (!q) return false;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let node: Text | null;
  while ((node = walker.nextNode() as Text | null)) {
    const idx = node.data.indexOf(q);
    if (idx < 0) continue;
    const range = document.createRange();
    range.setStart(node, idx);
    range.setEnd(node, idx + q.length);
    const mark = document.createElement("mark");
    mark.dataset.hid = hid;
    mark.className = HIGHLIGHT_COLORS.find((c) => c.key === color)?.mark ?? "reader-hl reader-hl-yellow";
    try {
      range.surroundContents(mark);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/* ============================================================ */
/*  Selection toolbar                                            */
/* ============================================================ */

export type SelectionInfo = {
  text: string;
  paragraphIndex: number | null;
  rect: DOMRect;
};

export function useReaderSelection(containerId: string) {
  const [selection, setSelection] = useState<SelectionInfo | null>(null);
  useEffect(() => {
    const root = document.getElementById(containerId);
    if (!root) return;
    const onUp = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) { setSelection(null); return; }
      const range = sel.getRangeAt(0);
      if (!root.contains(range.commonAncestorContainer)) { setSelection(null); return; }
      const text = sel.toString().trim();
      if (text.length < 2) { setSelection(null); return; }
      const paragraphs = collectParagraphs(root);
      const container = range.commonAncestorContainer.nodeType === 1
        ? range.commonAncestorContainer as Element
        : range.commonAncestorContainer.parentElement;
      const idx = container
        ? paragraphs.findIndex((p) => p === container || p.contains(container))
        : -1;
      setSelection({
        text, paragraphIndex: idx >= 0 ? idx : null, rect: range.getBoundingClientRect(),
      });
    };
    const clear = () => setSelection(null);
    document.addEventListener("mouseup", onUp);
    document.addEventListener("keyup", onUp);
    document.addEventListener("selectionchange", () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) clear();
    });
    return () => {
      document.removeEventListener("mouseup", onUp);
      document.removeEventListener("keyup", onUp);
    };
  }, [containerId]);
  return { selection, clear: () => setSelection(null) };
}

export function SelectionToolbar({
  selection, onHighlight, onNote, onAI,
}: {
  selection: SelectionInfo;
  onHighlight: (c: HighlightColor) => void;
  onNote: () => void;
  onAI: (action: "explain" | "simplify" | "summarize" | "flashcards" | "mcqs") => void;
}) {
  // Position above selection, clamped to viewport.
  const style = useMemo(() => {
    const top = Math.max(8, selection.rect.top + window.scrollY - 48);
    const left = Math.min(
      window.innerWidth - 360,
      Math.max(8, selection.rect.left + selection.rect.width / 2 - 180),
    );
    return { top, left };
  }, [selection.rect]);

  return (
    <div
      role="toolbar"
      aria-label="Selection actions"
      className="absolute z-40 flex items-center gap-1 rounded-xl border border-border bg-popover shadow-lg p-1"
      style={{ top: style.top, left: style.left }}
      onMouseDown={(e) => e.preventDefault()}
    >
      {HIGHLIGHT_COLORS.map((c) => (
        <button
          key={c.key}
          onClick={() => onHighlight(c.key)}
          title={`Highlight ${c.label.toLowerCase()}`}
          aria-label={`Highlight ${c.label.toLowerCase()}`}
          className={`size-6 rounded-full border border-border/60 ${c.swatch} hover:scale-110 transition-transform`}
        />
      ))}
      <div className="w-px h-6 bg-border mx-1" />
      <ToolbarBtn label="Add note" onClick={onNote}><StickyNote className="size-4" /></ToolbarBtn>
      <div className="w-px h-6 bg-border mx-1" />
      <ToolbarBtn label="Explain"    onClick={() => onAI("explain")}><Sparkles className="size-4" /></ToolbarBtn>
      <ToolbarBtn label="Simplify"   onClick={() => onAI("simplify")}><Wand2 className="size-4" /></ToolbarBtn>
      <ToolbarBtn label="Summarize"  onClick={() => onAI("summarize")}><FileText className="size-4" /></ToolbarBtn>
      <ToolbarBtn label="Flashcards" onClick={() => onAI("flashcards")}><BookOpen className="size-4" /></ToolbarBtn>
      <ToolbarBtn label="MCQs"       onClick={() => onAI("mcqs")}><ListChecks className="size-4" /></ToolbarBtn>
    </div>
  );
}

function ToolbarBtn({
  children, label, onClick,
}: { children: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className="inline-flex items-center justify-center size-8 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </button>
  );
}

/* ============================================================ */
/*  Right-side annotations panel                                 */
/* ============================================================ */

export type AIResult = {
  id: string;
  action: string;
  quote: string;
  status: "loading" | "done" | "error";
  content?: string;
  error?: string;
};

export function ReaderAnnotationsPanel({
  userId, noteId, aiResults, onDismissAI, onScrollToHighlight, onScrollToParagraph,
  outlineSlot,
}: {
  userId: string;
  noteId: string;
  aiResults: AIResult[];
  onDismissAI: (id: string) => void;
  onScrollToHighlight: (id: string) => void;
  onScrollToParagraph: (idx: number) => void;
  outlineSlot: React.ReactNode;
}) {
  const highlightsQ  = useHighlights(userId, noteId);
  const bookmarksQ   = useBookmarks(userId, noteId);
  const annotationsQ = useAnnotations(userId, noteId);
  const delHl        = useDeleteHighlight(userId, noteId);
  const delBm        = useDeleteBookmark(userId, noteId);
  const togglePin    = useToggleBookmarkPin(userId, noteId);
  const upsertAnn    = useUpsertAnnotation(userId, noteId);
  const delAnn       = useDeleteAnnotation(userId, noteId);

  const [tab, setTab] = useState<string>("outline");
  useEffect(() => { if (aiResults.length > 0) setTab("ai"); }, [aiResults.length]);

  return (
    <Tabs value={tab} onValueChange={setTab} className="flex flex-col h-full">
      <TabsList className="grid grid-cols-5 mx-2 mt-2">
        <TabsTrigger value="outline" title="Outline">TOC</TabsTrigger>
        <TabsTrigger value="highlights" title="Highlights">
          <Highlighter className="size-3.5" />
        </TabsTrigger>
        <TabsTrigger value="bookmarks" title="Bookmarks">
          <Bookmark className="size-3.5" />
        </TabsTrigger>
        <TabsTrigger value="notes" title="Quick notes">
          <StickyNote className="size-3.5" />
        </TabsTrigger>
        <TabsTrigger value="ai" title="AI actions">
          <Sparkles className="size-3.5" />
        </TabsTrigger>
      </TabsList>

      <ScrollArea className="flex-1 mt-2">
        <TabsContent value="outline" className="px-3 pb-3">{outlineSlot}</TabsContent>

        <TabsContent value="highlights" className="px-3 pb-3 space-y-1.5">
          <ListState loading={highlightsQ.isLoading} empty={highlightsQ.data?.length === 0} emptyLabel="Select text to add highlights." />
          {(highlightsQ.data ?? []).map((h) => {
            const swatch = HIGHLIGHT_COLORS.find((c) => c.key === h.color)?.swatch ?? "bg-yellow-300";
            return (
              <div key={h.id} className="group rounded-lg border border-border/60 bg-card p-2">
                <div className="flex items-start gap-2">
                  <span className={`mt-1 inline-block size-2.5 rounded-full ${swatch}`} />
                  <button
                    className="flex-1 text-left text-xs leading-snug text-foreground/90 line-clamp-3 hover:text-brand"
                    onClick={() => onScrollToHighlight(h.id)}
                  >
                    {h.quote}
                  </button>
                  <button
                    aria-label="Delete highlight"
                    className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                    onClick={() => delHl.mutate(h.id)}
                  ><Trash2 className="size-3.5" /></button>
                </div>
              </div>
            );
          })}
        </TabsContent>

        <TabsContent value="bookmarks" className="px-3 pb-3 space-y-1.5">
          <ListState loading={bookmarksQ.isLoading} empty={bookmarksQ.data?.length === 0} emptyLabel="No bookmarks yet." />
          {(bookmarksQ.data ?? []).map((b: BookmarkRow) => (
            <div key={b.id} className="group flex items-start gap-2 rounded-lg border border-border/60 bg-card p-2">
              <Bookmark className={`mt-0.5 size-3.5 ${b.pinned ? "text-brand" : "text-muted-foreground"}`} />
              <button
                className="flex-1 text-left text-xs leading-snug text-foreground/90 hover:text-brand"
                onClick={() => b.paragraph_index != null && onScrollToParagraph(b.paragraph_index)}
              >
                <div className="font-medium">{b.name ?? `${b.kind[0].toUpperCase()}${b.kind.slice(1)} bookmark`}</div>
                <div className="text-[10px] text-muted-foreground uppercase tracking-wide">{b.kind}</div>
              </button>
              <button
                aria-label={b.pinned ? "Unpin bookmark" : "Pin bookmark"}
                className="text-muted-foreground hover:text-foreground"
                onClick={() => togglePin.mutate({ id: b.id, pinned: !b.pinned })}
              >{b.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}</button>
              <button
                aria-label="Delete bookmark"
                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                onClick={() => delBm.mutate(b.id)}
              ><Trash2 className="size-3.5" /></button>
            </div>
          ))}
        </TabsContent>

        <TabsContent value="notes" className="px-3 pb-3 space-y-2">
          <NewAnnotationForm
            onSubmit={(body) => upsertAnn.mutate({ body })}
            pending={upsertAnn.isPending}
          />
          <ListState loading={annotationsQ.isLoading} empty={annotationsQ.data?.length === 0} emptyLabel="No notes yet." />
          {(annotationsQ.data ?? []).map((a: Annotation) => (
            <AnnotationCard
              key={a.id}
              annotation={a}
              onSave={(body) => upsertAnn.mutate({ id: a.id, body })}
              onDelete={() => delAnn.mutate(a.id)}
            />
          ))}
        </TabsContent>

        <TabsContent value="ai" className="px-3 pb-3 space-y-2">
          {aiResults.length === 0 && (
            <p className="text-xs text-muted-foreground px-1">
              Select text in the reader and use the toolbar to Explain, Simplify, Summarize, or generate Flashcards / MCQs.
            </p>
          )}
          {aiResults.map((r) => (
            <div key={r.id} className="rounded-lg border border-border/60 bg-card p-2.5">
              <div className="flex items-start gap-2">
                <div className="flex-1">
                  <div className="text-[10px] uppercase tracking-wide text-brand font-semibold">{r.action}</div>
                  <div className="text-xs text-muted-foreground line-clamp-2 mt-0.5 italic">“{r.quote}”</div>
                </div>
                <button aria-label="Dismiss" onClick={() => onDismissAI(r.id)} className="text-muted-foreground hover:text-foreground">
                  <X className="size-3.5" />
                </button>
              </div>
              <div className="mt-2 text-xs whitespace-pre-wrap text-foreground/90 min-h-[1.5rem]">
                {r.status === "loading" && <span className="inline-flex items-center gap-1.5 text-muted-foreground"><Loader2 className="size-3.5 animate-spin" /> Thinking…</span>}
                {r.status === "error" && <span className="text-destructive">{r.error}</span>}
                {r.status === "done" && r.content}
              </div>
            </div>
          ))}
        </TabsContent>
      </ScrollArea>
    </Tabs>
  );
}

function ListState({ loading, empty, emptyLabel }: { loading: boolean; empty: boolean; emptyLabel: string }) {
  if (loading) return <p className="text-xs text-muted-foreground px-1">Loading…</p>;
  if (empty) return <p className="text-xs text-muted-foreground px-1">{emptyLabel}</p>;
  return null;
}

function NewAnnotationForm({ onSubmit, pending }: { onSubmit: (body: string) => void; pending: boolean }) {
  const [v, setV] = useState("");
  return (
    <form
      className="space-y-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        const body = v.trim();
        if (!body) return;
        onSubmit(body); setV("");
      }}
    >
      <Textarea
        value={v} onChange={(e) => setV(e.target.value)}
        placeholder="Quick note… (markdown supported)"
        rows={2}
        className="text-xs resize-none"
      />
      <Button type="submit" size="sm" disabled={!v.trim() || pending} className="w-full">
        <StickyNote className="size-3.5 mr-1" /> Add note
      </Button>
    </form>
  );
}

function AnnotationCard({
  annotation, onSave, onDelete,
}: { annotation: Annotation; onSave: (body: string) => void; onDelete: () => void }) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(annotation.body);
  useEffect(() => setV(annotation.body), [annotation.body]);
  return (
    <div className="group rounded-lg border border-border/60 bg-card p-2">
      {editing ? (
        <div className="space-y-1.5">
          <Textarea value={v} onChange={(e) => setV(e.target.value)} rows={3} className="text-xs resize-none" />
          <div className="flex gap-1.5">
            <Button size="sm" onClick={() => { onSave(v.trim()); setEditing(false); }}>Save</Button>
            <Button size="sm" variant="ghost" onClick={() => { setV(annotation.body); setEditing(false); }}>Cancel</Button>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-2">
          <button className="flex-1 text-left text-xs whitespace-pre-wrap text-foreground/90" onClick={() => setEditing(true)}>
            {annotation.body}
          </button>
          <button aria-label="Delete note" className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive" onClick={onDelete}>
            <Trash2 className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================ */
/*  AI action runner                                             */
/* ============================================================ */

export function useAIActions(userId: string, noteId: string) {
  const [results, setResults] = useState<AIResult[]>([]);
  const seq = useRef(0);

  const dismiss = useCallback((id: string) => {
    setResults((r) => r.filter((x) => x.id !== id));
  }, []);

  const run = useCallback(async (
    action: "explain" | "simplify" | "summarize" | "flashcards" | "mcqs",
    quote: string,
  ) => {
    seq.current += 1;
    const id = `ai-${Date.now()}-${seq.current}`;
    setResults((r) => [{ id, action, quote, status: "loading" }, ...r]);
    try {
      let content = "";
      if (action === "flashcards") {
        const raw = await generateFlashcards({ data: { prompt: quote, count: 5 } }) as { flashcards?: { front: string; back: string }[] };
        content = (raw.flashcards ?? [])
          .map((f, i) => `${i + 1}. Q: ${f.front}\n   A: ${f.back}`).join("\n\n") || "No flashcards generated.";
      } else if (action === "mcqs") {
        const raw = await generateQuiz({ data: { prompt: quote, count: 5, type: "mcq", difficulty: "mixed" } }) as { questions?: { question?: string; text?: string; options?: string[]; correctIndex?: number; answer?: unknown }[] };
        content = (raw.questions ?? []).map((q, i) => {
          const stem = q.question ?? q.text ?? "";
          const opts = (q.options ?? []).map((o, j) => `  ${String.fromCharCode(65 + j)}. ${o}`).join("\n");
          return `${i + 1}. ${stem}\n${opts}`;
        }).join("\n\n") || "No questions generated.";
      } else {
        // explain / simplify / summarize → text prompts via generic path.
        const map = {
          explain:   { kind: "explain",   prefix: "Explain the following in clear, exam-focused prose:" },
          simplify:  { kind: "explain",   prefix: "Simplify the following into plain language a beginner can grasp:" },
          summarize: { kind: "notes",     prefix: "Summarize the following as concise study notes:" },
        }[action];
        if (map.kind === "notes") {
          const raw = await generateNotes({ data: { prompt: `${map.prefix}\n\n${quote}`, format: "summary" } }) as { content?: string };
          content = raw.content ?? "";
        } else {
          const raw = await explainQuestion({ data: { context: `${map.prefix}\n\n${quote}` } }) as { content?: string };
          content = raw.content ?? "";
        }
      }
      setResults((r) => r.map((x) => x.id === id ? { ...x, status: "done", content } : x));
      void publishReaderEvent(userId, noteId, "ai.explanation.generated",
        { action, quote_len: quote.length });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "AI request failed.";
      setResults((r) => r.map((x) => x.id === id ? { ...x, status: "error", error: msg } : x));
      toast.error(msg);
    }
  }, [userId, noteId]);

  return { results, run, dismiss };
}

/* ============================================================ */
/*  Toolbar bookmark button                                      */
/* ============================================================ */

export function BookmarkQuickButton({ userId, noteId }: { userId: string; noteId: string }) {
  const create = useCreateBookmark(userId, noteId);
  return (
    <button
      type="button"
      aria-label="Bookmark this note"
      title="Bookmark this note"
      onClick={() => {
        create.mutate({ kind: "chapter", name: null }, {
          onSuccess: () => toast.success("Bookmarked"),
        });
      }}
      className="inline-flex items-center justify-center size-9 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      <BookmarkPlus className="size-4" />
    </button>
  );
}

/* ============================================================ */
/*  Create-highlight helper (used from route)                    */
/* ============================================================ */

export function useCreateHighlightFromSelection(userId: string, noteId: string) {
  const create = useCreateHighlight(userId, noteId);
  return (sel: SelectionInfo, color: HighlightColor) => {
    const [prefix, suffix] = neighbourContext(sel.text);
    create.mutate({
      color,
      quote: sel.text,
      prefix, suffix,
      paragraph_index: sel.paragraphIndex,
    });
    window.getSelection()?.removeAllRanges();
  };
}

function neighbourContext(_text: string): [string | null, string | null] {
  // Placeholder — full prefix/suffix capture lands with the offset-based
  // anchor upgrade in Slice 3.
  return [null, null];
}
