// Slice B — Active Study Layer for AI Notes.
//
// One component owns:
//   • Sticky Study Toolbar (desktop pill + mobile bottom sheet)
//   • Text-selection popup (Explain, Example, Translate, Flashcards, Summarize, Ask Raman)
//   • Revision Mode (separate cached layer, does NOT overwrite the note)
//   • In-note Ctrl+F search with highlights, next/prev, and match counter
//   • Async AI response dialog — reading is never blocked
//
// All AI calls reuse the existing server functions (generateQuiz,
// generateFlashcards, generateMindMap, generateRevisionPack, explainQuestion,
// solveDoubt). No backend, routing, prompt, resilience, or storage change.

import {
  useCallback, useEffect, useMemo, useRef, useState, type ReactNode,
} from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Brain, Layers, Sparkles, HelpCircle, Network, MessageSquare,
  RotateCcw, BookOpenCheck, Search, X, ChevronUp, ChevronDown,
  Wand2, Languages, ListChecks, Quote, Loader2,
} from "lucide-react";

import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { NotebookMarkdown } from "@/components/ai/notebook-markdown";

// ---------------- Types ----------------

export type StudyNote = {
  id: string;
  title: string;
  subject?: string | null;
  topic?: string | null;
  format?: string | null;
  difficulty?: "Beginner" | "Intermediate" | "Advanced";
};

type StudyAction =
  | "quiz" | "flashcards" | "explain-hard" | "practice"
  | "mindmap" | "ask-raman";

type SelectionAction =
  | "explain-simple" | "example" | "translate"
  | "flashcards-selection" | "summarize" | "ask-selection";

type ViewMode = "normal" | "revision";

// ---------------- Helpers ----------------

function contextBlock(note: StudyNote, content: string, extra?: string) {
  const head = [
    note.subject ? `Subject: ${note.subject}` : null,
    note.topic ? `Topic: ${note.topic}` : null,
    note.difficulty ? `Difficulty: ${note.difficulty}` : null,
    note.format ? `Note format: ${note.format}` : null,
    `Note title: ${note.title}`,
  ].filter(Boolean).join("\n");
  const body = content.slice(0, 12_000);
  return `${head}\n\n---\nNote content:\n${body}${extra ? `\n\n---\n${extra}` : ""}`;
}

function firstHeading(md: string): string | null {
  const m = md.match(/^\s*#{1,3}\s+(.+?)\s*$/m);
  return m ? m[1].trim() : null;
}

// ---------------- Public API ----------------

export function StudyLayer({
  note, content, children,
}: {
  note: StudyNote;
  content: string;
  children: (displayed: string) => ReactNode;
}) {
  const navigate = useNavigate();
  const [view, setView] = useState<ViewMode>("normal");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [action, setAction] = useState<{
    kind: StudyAction | SelectionAction;
    title: string;
    prompt: string;
    selection?: string;
  } | null>(null);

  // Revision Mode — fetched once per note+content signature, cached.
  const revisionKey = useMemo(
    () => ["ai-notes-revision", note.id, content.length],
    [note.id, content.length],
  );
  const revision = useQuery({
    queryKey: revisionKey,
    enabled: view === "revision" && content.trim().length > 0,
    staleTime: 1000 * 60 * 60,
    queryFn: async () => {
      const { generateRevisionPack } = await import("@/lib/ai.functions");
      const res: any = await generateRevisionPack({
        data: {
          context: contextBlock(
            note, content,
            "Produce a REVISION LAYER (do NOT rewrite the note). Include these sections as markdown h2:\n" +
            "Key Points, Important Definitions, Formula Sheet (only if applicable),\n" +
            "Important Facts, Common Mistakes, Exam Tips, Last-Minute Revision.",
          ),
        },
      });
      return (res?.content as string) || "";
    },
  });

  const displayed = view === "revision" && revision.data ? revision.data : content;

  // ---------------- Study toolbar actions ----------------

  const runStudyAction = useCallback((kind: StudyAction) => {
    if (kind === "ask-raman") {
      // Ask Raman opens Nova — the existing tutor surface — with note context.
      try {
        sessionStorage.setItem(
          "raman-nova:context",
          JSON.stringify({
            source: "ai-notes",
            noteId: note.id,
            title: note.title,
            subject: note.subject ?? null,
            topic: note.topic ?? null,
            excerpt: content.slice(0, 6000),
          }),
        );
      } catch { /* ignore */ }
      void navigate({ to: "/ai/nova" });
      return;
    }
    const meta: Record<Exclude<StudyAction, "ask-raman">, { title: string }> = {
      quiz: { title: "Quiz on this note" },
      flashcards: { title: "Flashcards from this note" },
      "explain-hard": { title: "Explain the difficult parts" },
      practice: { title: "Practice questions" },
      mindmap: { title: "Mind map of this note" },
    };
    setAction({ kind, title: meta[kind].title, prompt: "" });
  }, [note, content]);

  // ---------------- Selection popup ----------------

  const [popup, setPopup] = useState<{ text: string; x: number; y: number } | null>(null);

  useEffect(() => {
    const container = document.getElementById("note-main");
    if (!container) return;
    const onUp = () => {
      const sel = window.getSelection();
      const text = sel?.toString().trim() ?? "";
      if (!text || text.length < 4 || text.length > 1_500) {
        setPopup(null); return;
      }
      const anchor = sel!.anchorNode as Node | null;
      if (!anchor || !container.contains(anchor)) { setPopup(null); return; }
      const rect = sel!.getRangeAt(0).getBoundingClientRect();
      // Fixed positioning is viewport-relative — do NOT add scrollX/Y.
      setPopup({
        text,
        x: rect.left + rect.width / 2,
        y: rect.top,
      });
    };
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("[data-selection-popup]")) return;
      setPopup(null);
    };
    const onSelChange = () => {
      const s = window.getSelection();
      if (!s || s.isCollapsed) setPopup(null);
    };
    document.addEventListener("mouseup", onUp);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("selectionchange", onSelChange);
    return () => {
      document.removeEventListener("mouseup", onUp);
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("selectionchange", onSelChange);
    };
  }, []);

  const runSelectionAction = useCallback((kind: SelectionAction) => {
    if (!popup) return;
    const selection = popup.text;
    const titleMap: Record<SelectionAction, string> = {
      "explain-simple": "Explain simply",
      "example": "Give an example",
      "translate": "Translate",
      "flashcards-selection": "Flashcards from selection",
      "summarize": "Summarize selection",
      "ask-selection": "Ask Raman about selection",
    };
    if (kind === "ask-selection") {
      try {
        sessionStorage.setItem(
          "raman-nova:context",
          JSON.stringify({
            source: "ai-notes-selection",
            noteId: note.id,
            title: note.title,
            selection,
          }),
        );
      } catch { /* ignore */ }
      void navigate({ to: "/ai/nova" });
      return;
    }
    setAction({ kind, title: titleMap[kind], prompt: "", selection });
    // Selection persists (we don't clear it) so the user can re-run actions.
  }, [popup, note, navigate]);

  // ---------------- In-note search (Ctrl+F) ----------------

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        const container = document.getElementById("note-main");
        if (!container) return;
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === "Escape" && searchOpen) {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchOpen]);

  return (
    <>
      {children(displayed)}

      {view === "revision" && revision.isLoading && (
        <div className="mx-auto max-w-3xl mt-4 text-sm text-muted-foreground inline-flex items-center gap-2 print:hidden">
          <Loader2 className="size-4 animate-spin" /> Generating revision layer…
        </div>
      )}
      {view === "revision" && revision.error && (
        <div className="mx-auto max-w-3xl mt-4 text-sm text-destructive print:hidden">
          Couldn't build revision layer. <button className="underline" onClick={() => revision.refetch()}>Retry</button>
        </div>
      )}

      <StudyToolbar
        view={view}
        onSetView={setView}
        onAction={runStudyAction}
        onOpenMobile={() => setMobileOpen(true)}
        onSearch={() => setSearchOpen(true)}
        revisionBusy={view === "revision" && revision.isLoading}
      />

      <MobileStudySheet
        open={mobileOpen}
        onOpenChange={setMobileOpen}
        view={view}
        onSetView={(v) => { setView(v); setMobileOpen(false); }}
        onAction={(k) => { runStudyAction(k); setMobileOpen(false); }}
        onSearch={() => { setSearchOpen(true); setMobileOpen(false); }}
      />

      {popup && (
        <SelectionPopup
          x={popup.x}
          y={popup.y}
          onRun={runSelectionAction}
          onClose={() => { setPopup(null); window.getSelection()?.removeAllRanges(); }}
        />
      )}

      {searchOpen && (
        <InNoteSearch
          onClose={() => setSearchOpen(false)}
          containerId="note-main"
        />
      )}

      <StudyResultDialog
        note={note}
        content={content}
        action={action}
        onClose={() => setAction(null)}
      />
    </>
  );
}

// ---------------- Toolbar ----------------

const STUDY_BUTTONS: {
  id: StudyAction; label: string; icon: any;
}[] = [
  { id: "quiz", label: "Quiz Me", icon: Brain },
  { id: "flashcards", label: "Flashcards", icon: Layers },
  { id: "explain-hard", label: "Explain Hard Parts", icon: Sparkles },
  { id: "practice", label: "Practice", icon: HelpCircle },
  { id: "mindmap", label: "Mind Map", icon: Network },
  { id: "ask-raman", label: "Ask Raman", icon: MessageSquare },
];

function StudyToolbar({
  view, onSetView, onAction, onOpenMobile, onSearch, revisionBusy,
}: {
  view: ViewMode;
  onSetView: (v: ViewMode) => void;
  onAction: (k: StudyAction) => void;
  onOpenMobile: () => void;
  onSearch: () => void;
  revisionBusy: boolean;
}) {
  return (
    <>
      {/* Desktop: sticky pill above the FAB */}
      <div
        role="toolbar"
        aria-label="Study toolbar"
        className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 hidden md:flex items-center gap-1 rounded-full border border-border bg-card/95 backdrop-blur px-2 py-1.5 shadow-lg print:hidden"
      >
        {STUDY_BUTTONS.map((b) => (
          <button
            key={b.id}
            onClick={() => onAction(b.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={b.label}
          >
            <b.icon className="size-3.5" />
            <span>{b.label}</span>
          </button>
        ))}
        <div className="mx-1 h-5 w-px bg-border" aria-hidden />
        <button
          onClick={() => onSetView(view === "revision" ? "normal" : "revision")}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            view === "revision" ? "bg-brand text-brand-foreground" : "hover:bg-muted"
          }`}
          aria-pressed={view === "revision"}
          aria-label="Toggle revision mode"
        >
          {revisionBusy ? <Loader2 className="size-3.5 animate-spin" /> : view === "revision" ? <RotateCcw className="size-3.5" /> : <BookOpenCheck className="size-3.5" />}
          <span>{view === "revision" ? "Original" : "Revision"}</span>
        </button>
        <button
          onClick={onSearch}
          className="inline-flex items-center justify-center size-8 rounded-full hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Search in note (Ctrl+F)"
          title="Search in note (Ctrl+F)"
        >
          <Search className="size-3.5" />
        </button>
      </div>

      {/* Mobile: floating "Study" button that opens bottom sheet */}
      <button
        onClick={onOpenMobile}
        className="fixed bottom-24 right-6 z-40 md:hidden inline-flex items-center gap-2 px-4 py-3 rounded-full bg-brand text-brand-foreground text-sm font-semibold shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring print:hidden"
        aria-label="Open study actions"
      >
        <Sparkles className="size-4" /> Study
      </button>
    </>
  );
}

function MobileStudySheet({
  open, onOpenChange, view, onSetView, onAction, onSearch,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  view: ViewMode;
  onSetView: (v: ViewMode) => void;
  onAction: (k: StudyAction) => void;
  onSearch: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="rounded-t-2xl">
        <SheetHeader>
          <SheetTitle>Study actions</SheetTitle>
        </SheetHeader>
        <div className="grid grid-cols-2 gap-2 mt-3">
          {STUDY_BUTTONS.map((b) => (
            <button
              key={b.id}
              onClick={() => onAction(b.id)}
              className="flex items-center gap-2 min-h-12 px-3 rounded-xl border border-border bg-card text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <b.icon className="size-4" /> {b.label}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            onClick={() => onSetView(view === "revision" ? "normal" : "revision")}
            className={`flex items-center justify-center gap-2 min-h-12 px-3 rounded-xl text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              view === "revision" ? "bg-brand text-brand-foreground" : "bg-muted"
            }`}
          >
            <BookOpenCheck className="size-4" />
            {view === "revision" ? "Show Original" : "Revision Mode"}
          </button>
          <button
            onClick={onSearch}
            className="flex items-center justify-center gap-2 min-h-12 px-3 rounded-xl bg-muted text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Search className="size-4" /> Search
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ---------------- Selection popup ----------------

const SELECTION_BUTTONS: { id: SelectionAction; label: string; icon: any }[] = [
  { id: "explain-simple", label: "Explain", icon: Wand2 },
  { id: "example", label: "Example", icon: Quote },
  { id: "translate", label: "Translate", icon: Languages },
  { id: "flashcards-selection", label: "Flashcards", icon: Layers },
  { id: "summarize", label: "Summarize", icon: ListChecks },
  { id: "ask-selection", label: "Ask Raman", icon: MessageSquare },
];

function SelectionPopup({
  x, y, onRun, onClose,
}: {
  x: number; y: number;
  onRun: (k: SelectionAction) => void;
  onClose: () => void;
}) {
  // Clamp horizontally; popup sits above the selection.
  const style = {
    left: Math.max(8, Math.min(x, window.innerWidth - 8)),
    top: Math.max(8, y - 12),
    transform: "translate(-50%, -100%)",
  } as const;
  return (
    <div
      data-selection-popup
      role="menu"
      aria-label="Text selection actions"
      style={style}
      className="fixed z-50 flex items-center gap-0.5 rounded-full border border-border bg-card/95 backdrop-blur px-1.5 py-1 shadow-lg print:hidden"
    >
      {SELECTION_BUTTONS.map((b) => (
        <button
          key={b.id}
          role="menuitem"
          onClick={() => onRun(b.id)}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <b.icon className="size-3" /> {b.label}
        </button>
      ))}
      <button
        onClick={onClose}
        aria-label="Close"
        className="inline-flex items-center justify-center size-6 rounded-full hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="size-3" />
      </button>
    </div>
  );
}

// ---------------- In-note search ----------------

function InNoteSearch({ onClose, containerId }: { onClose: () => void; containerId: string }) {
  const [q, setQ] = useState("");
  const [total, setTotal] = useState(0);
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const marksRef = useRef<HTMLElement[]>([]);

  useEffect(() => { inputRef.current?.focus(); }, []);

  // Highlight matches inside the container.
  useEffect(() => {
    const container = document.getElementById(containerId);
    if (!container) return;
    unmark(container);
    if (!q || q.length < 2) {
      marksRef.current = [];
      setTotal(0); setIdx(0);
      return;
    }
    const marks = mark(container, q);
    marksRef.current = marks;
    setTotal(marks.length);
    setIdx(marks.length ? 1 : 0);
    if (marks.length) scrollToMark(marks[0], 0);
    return () => unmark(container);
  }, [q, containerId]);

  const go = (dir: 1 | -1) => {
    if (!marksRef.current.length) return;
    const next = ((idx - 1 + dir + marksRef.current.length) % marksRef.current.length);
    setIdx(next + 1);
    scrollToMark(marksRef.current[next], next);
  };

  return (
    <div
      role="dialog"
      aria-label="Search in note"
      className="fixed top-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full border border-border bg-card/95 backdrop-blur px-3 py-2 shadow-lg print:hidden"
    >
      <Search className="size-3.5 text-muted-foreground" />
      <input
        ref={inputRef}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); go(e.shiftKey ? -1 : 1); }
          if (e.key === "Escape") onClose();
        }}
        placeholder="Search in this note…"
        className="w-56 bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
      />
      <span
        className={`text-[11px] tabular-nums ${q.length >= 2 && total === 0 ? "text-destructive" : "text-muted-foreground"}`}
        aria-live="polite"
      >
        {q.length < 2 ? "type to search" : total === 0 ? "no matches" : `${idx}/${total}`}
      </span>
      <button aria-label="Previous match" onClick={() => go(-1)} className="p-1 rounded hover:bg-muted"><ChevronUp className="size-3.5" /></button>
      <button aria-label="Next match" onClick={() => go(1)} className="p-1 rounded hover:bg-muted"><ChevronDown className="size-3.5" /></button>
      <button aria-label="Close search" onClick={onClose} className="p-1 rounded hover:bg-muted"><X className="size-3.5" /></button>
    </div>
  );
}

const MARK_CLASS = "note-search-mark";
const MARK_ACTIVE_CLASS = "note-search-mark--active";

function mark(root: HTMLElement, query: string): HTMLElement[] {
  const q = query.toLowerCase();
  const out: HTMLElement[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const p = node.parentElement;
      if (!p) return NodeFilter.FILTER_REJECT;
      if (p.closest("script,style,mark." + MARK_CLASS)) return NodeFilter.FILTER_REJECT;
      if (!node.nodeValue || !node.nodeValue.toLowerCase().includes(q)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  const targets: Text[] = [];
  let n: Node | null = walker.nextNode();
  while (n) { targets.push(n as Text); n = walker.nextNode(); }
  for (const t of targets) {
    const text = t.nodeValue!;
    const lower = text.toLowerCase();
    let i = 0;
    const frag = document.createDocumentFragment();
    while (i < text.length) {
      const found = lower.indexOf(q, i);
      if (found === -1) {
        frag.appendChild(document.createTextNode(text.slice(i)));
        break;
      }
      if (found > i) frag.appendChild(document.createTextNode(text.slice(i, found)));
      const mk = document.createElement("mark");
      mk.className = MARK_CLASS;
      mk.textContent = text.slice(found, found + q.length);
      frag.appendChild(mk);
      out.push(mk);
      i = found + q.length;
    }
    t.parentNode?.replaceChild(frag, t);
  }
  return out;
}

function unmark(root: HTMLElement) {
  const marks = root.querySelectorAll("mark." + MARK_CLASS);
  marks.forEach((m) => {
    const parent = m.parentNode;
    if (!parent) return;
    parent.replaceChild(document.createTextNode(m.textContent ?? ""), m);
    parent.normalize();
  });
}

function scrollToMark(mk: HTMLElement, _i: number) {
  document.querySelectorAll("mark." + MARK_ACTIVE_CLASS).forEach((n) => n.classList.remove(MARK_ACTIVE_CLASS));
  mk.classList.add(MARK_ACTIVE_CLASS);
  const reduce = typeof window !== "undefined"
    && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  mk.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
}

// ---------------- AI response dialog ----------------

function StudyResultDialog({
  note, content, action, onClose,
}: {
  note: StudyNote;
  content: string;
  action: {
    kind: StudyAction | SelectionAction;
    title: string;
    prompt: string;
    selection?: string;
  } | null;
  onClose: () => void;
}) {
  const open = action !== null;

  // Stable cache key: same note + same selection/kind = same result.
  const key = action
    ? ["ai-notes-study", note.id, content.length, action.kind, action.selection ?? ""]
    : ["ai-notes-study", "idle"];

  const q = useQuery({
    queryKey: key,
    enabled: open,
    staleTime: 1000 * 60 * 30,
    queryFn: async () => runStudyRequest(action!, note, content),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => { if (!v) onClose(); }}
    >
      <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-brand" /> {action?.title ?? "Study"}
          </DialogTitle>
          {action?.selection && (
            <DialogDescription className="line-clamp-3 italic">
              "{action.selection}"
            </DialogDescription>
          )}
        </DialogHeader>

        {q.isLoading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
            <Loader2 className="size-4 animate-spin text-brand" />
            {loadingMessage(action?.kind)}
          </div>
        )}

        {q.error && (
          <div className="text-sm text-destructive py-4">
            Couldn't complete this request.{" "}
            <button className="underline" onClick={() => q.refetch()}>Retry</button>
          </div>
        )}

        {q.data && q.data.trim() && (
          <div className="prose prose-sm max-w-none dark:prose-invert">
            <NotebookMarkdown text={q.data} />
          </div>
        )}

        {q.isSuccess && (!q.data || !q.data.trim()) && (
          <div className="text-sm text-muted-foreground py-4">
            Raman didn't find enough in this note to answer that yet.{" "}
            <button className="underline" onClick={() => q.refetch()}>Try again</button>
            {" "}or highlight a shorter passage.
          </div>
        )}

        {action?.kind === "quiz" && q.data && (
          <div className="mt-3">
            <Link
              to="/ai/quiz-studio"
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-brand text-brand-foreground"
            >
              Open in Quiz Studio
            </Link>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function loadingMessage(kind?: StudyAction | SelectionAction) {
  switch (kind) {
    case "quiz": return "Preparing quiz…";
    case "flashcards":
    case "flashcards-selection": return "Creating flashcards…";
    case "practice": return "Generating practice questions…";
    case "mindmap": return "Building mind map…";
    case "explain-hard": return "Finding the trickiest parts…";
    case "explain-simple": return "Explaining simply…";
    case "example": return "Cooking up an example…";
    case "translate": return "Translating…";
    case "summarize": return "Summarizing…";
    default: return "Working on it…";
  }
}

async function runStudyRequest(
  action: {
    kind: StudyAction | SelectionAction;
    selection?: string;
  },
  note: StudyNote,
  content: string,
): Promise<string> {
  const ai = await import("@/lib/ai.functions");
  const subj = note.subject || note.topic || firstHeading(content) || note.title;

  try {
    switch (action.kind) {
      case "quiz": {
        const res: any = await ai.generateQuiz({
          data: {
            topic: `${subj}\n\nUse ONLY the following note content as source material:\n${content.slice(0, 12_000)}`,
            count: 8,
            difficulty: "mixed",
            type: "mcq",
          },
        });
        return quizToMarkdown(res);
      }
      case "practice": {
        const res: any = await ai.generateQuiz({
          data: {
            topic: `Practice questions for: ${subj}\n\nUse ONLY the following note content:\n${content.slice(0, 12_000)}`,
            count: 6,
            difficulty: "mixed",
            type: "short",
          },
        });
        return quizToMarkdown(res);
      }
      case "flashcards": {
        const res: any = await ai.generateFlashcards({
          data: {
            topic: `${subj}\n\nUse ONLY this note content:\n${content.slice(0, 12_000)}`,
            count: 12,
          },
        });
        return flashcardsToMarkdown(res);
      }
      case "flashcards-selection": {
        const res: any = await ai.generateFlashcards({
          data: {
            topic: `${subj}\n\nCreate flashcards from ONLY this excerpt:\n${action.selection ?? ""}`,
            count: 6,
          },
        });
        return flashcardsToMarkdown(res);
      }
      case "mindmap": {
        const res: any = await ai.generateMindMap({
          data: { topic: `${subj}\n\nUse ONLY this note content:\n${content.slice(0, 12_000)}` },
        });
        return mindmapToMarkdown(res);
      }
      case "explain-hard": {
        const res: any = await ai.explainQuestion({
          data: {
            context: contextBlock(
              note, content,
              "Identify the 3-5 hardest concepts a student may struggle with in this note. For each: quote the tricky part, explain it in the simplest possible terms, add one intuitive analogy, and end with one quick check question.",
            ),
          },
        });
        return (res?.content as string) || "No response.";
      }
      case "explain-simple": {
        const res: any = await ai.explainQuestion({
          data: {
            context: contextBlock(
              note, content,
              `Explain this excerpt in the simplest possible terms for a student. Use a short analogy.\n\nExcerpt:\n${action.selection ?? ""}`,
            ),
          },
        });
        return (res?.content as string) || "No response.";
      }
      case "example": {
        const res: any = await ai.explainQuestion({
          data: {
            context: contextBlock(
              note, content,
              `Give ONE concrete, worked example that illustrates this excerpt. Show the reasoning step by step.\n\nExcerpt:\n${action.selection ?? ""}`,
            ),
          },
        });
        return (res?.content as string) || "No response.";
      }
      case "translate": {
        const res: any = await ai.explainQuestion({
          data: {
            context: contextBlock(
              note, content,
              `Translate this excerpt to Hindi and provide a short Hinglish gloss for tricky terms. Keep formulas untouched.\n\nExcerpt:\n${action.selection ?? ""}`,
            ),
          },
        });
        return (res?.content as string) || "No response.";
      }
      case "summarize": {
        const res: any = await ai.explainQuestion({
          data: {
            context: contextBlock(
              note, content,
              `Summarize this excerpt in 3-5 crisp bullet points suitable for revision.\n\nExcerpt:\n${action.selection ?? ""}`,
            ),
          },
        });
        return (res?.content as string) || "No response.";
      }
      default:
        return "";
    }
  } catch (e: any) {
    toast.error(e?.message || "AI request failed");
    throw e;
  }
}

// ---------------- Result formatters ----------------

function quizToMarkdown(res: any): string {
  if (typeof res?.content === "string" && res.content.trim()) return res.content;
  const qs: any[] = res?.questions ?? res?.data?.questions ?? [];
  if (!Array.isArray(qs) || qs.length === 0) return "No questions returned.";
  return qs.map((q, i) => {
    const opts = Array.isArray(q.options) ? q.options : [];
    const optBlock = opts.map((o: string, k: number) => `- ${String.fromCharCode(65 + k)}. ${o}`).join("\n");
    const ans = q.answer ?? q.correct ?? "";
    return `### Q${i + 1}. ${q.question ?? q.stem ?? ""}\n${optBlock}${ans ? `\n\n> **Answer:** ${ans}` : ""}${q.explanation ? `\n\n${q.explanation}` : ""}`;
  }).join("\n\n");
}

function flashcardsToMarkdown(res: any): string {
  if (typeof res?.content === "string" && res.content.trim()) return res.content;
  const cards: any[] = res?.cards ?? res?.flashcards ?? res?.data?.cards ?? [];
  if (!Array.isArray(cards) || cards.length === 0) return "No flashcards returned.";
  return cards.map((c, i) => `**${i + 1}. ${c.front ?? c.q ?? c.question ?? ""}**\n\n${c.back ?? c.a ?? c.answer ?? ""}`).join("\n\n---\n\n");
}

function mindmapToMarkdown(res: any): string {
  if (typeof res?.content === "string" && res.content.trim()) return res.content;
  const nodes = res?.mindmap ?? res?.nodes ?? res?.data;
  if (!nodes) return "No mind map returned.";
  try { return "```json\n" + JSON.stringify(nodes, null, 2) + "\n```"; }
  catch { return String(nodes); }
}
