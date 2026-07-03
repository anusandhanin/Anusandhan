// Floating contextual toolbar shown when a student selects text inside the
// PDF workspace. Twelve actions live here (AI, organize, utility). Renders as
// an absolutely-positioned popover anchored to the selection rect. On small
// screens it snaps to the bottom of the viewport as a sheet.

import { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  Wand2,
  Languages,
  BookOpen,
  MessageSquare,
  StickyNote,
  Layers,
  HelpCircle,
  Network,
  Bookmark,
  Highlighter,
  Copy,
  X,
} from "lucide-react";

export type ToolbarAction =
  | "explain" | "simplify" | "translate" | "summarize" | "ask"
  | "notes" | "flashcards" | "quiz" | "mindmap"
  | "bookmark" | "highlight" | "copy";

export type HighlightColor = "yellow" | "green" | "blue" | "pink";

const HIGHLIGHT_META: Record<HighlightColor, { swatch: string; label: string }> = {
  yellow: { swatch: "#fde68a", label: "Yellow — key idea" },
  green:  { swatch: "#bbf7d0", label: "Green — formula" },
  blue:   { swatch: "#bfdbfe", label: "Blue — definition" },
  pink:   { swatch: "#fbcfe8", label: "Pink — mistake" },
};

const ACTIONS: Array<{ id: ToolbarAction; label: string; short: string; icon: React.ComponentType<{ className?: string }>; hint: string }> = [
  { id: "explain",    label: "Explain",     short: "E", icon: Sparkles,       hint: "Explain this in simple language" },
  { id: "simplify",   label: "Simplify",    short: "S", icon: Wand2,          hint: "Make this easier to understand" },
  { id: "translate",  label: "Translate",   short: "T", icon: Languages,      hint: "Translate to Hindi" },
  { id: "summarize",  label: "Summarize",   short: "U", icon: BookOpen,       hint: "Summarize in bullets" },
  { id: "ask",        label: "Ask Raman",   short: "R", icon: MessageSquare,  hint: "Ask a question about this" },
  { id: "notes",      label: "Notes",       short: "N", icon: StickyNote,     hint: "Generate premium notes" },
  { id: "flashcards", label: "Flashcards",  short: "F", icon: Layers,         hint: "Turn this into flashcards" },
  { id: "quiz",       label: "Quiz",        short: "Q", icon: HelpCircle,     hint: "Make a quiz from this" },
  { id: "mindmap",    label: "Mind Map",    short: "M", icon: Network,        hint: "Visualize as a mind map" },
  { id: "bookmark",   label: "Bookmark",    short: "B", icon: Bookmark,       hint: "Save this passage" },
  { id: "highlight",  label: "Highlight",   short: "H", icon: Highlighter,    hint: "Highlight (pick a color)" },
  { id: "copy",       label: "Copy",        short: "C", icon: Copy,           hint: "Copy to clipboard" },
];

type Props = {
  rect: DOMRect;
  selection: string;
  onAction: (action: ToolbarAction, color?: HighlightColor) => void;
  onDismiss: () => void;
};

export function SelectionToolbar({ rect, selection, onAction, onDismiss }: Props) {
  const [pickHighlight, setPickHighlight] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Position: prefer above the selection; fall back below if not enough room.
  const isMobile = typeof window !== "undefined" && window.innerWidth < 640;
  const style: React.CSSProperties = isMobile
    ? { position: "fixed", left: 8, right: 8, bottom: 16, zIndex: 60 }
    : (() => {
        const top = rect.top + window.scrollY;
        const above = top - 12;
        const preferAbove = rect.top > 120;
        return {
          position: "absolute",
          top: preferAbove ? above : rect.bottom + window.scrollY + 12,
          left: Math.max(8, rect.left + window.scrollX + rect.width / 2),
          transform: preferAbove ? "translate(-50%, -100%)" : "translate(-50%, 0)",
          zIndex: 60,
        };
      })();

  // Keyboard shortcuts while toolbar is open.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") { onDismiss(); return; }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toUpperCase();
      const hit = ACTIONS.find((a) => a.short === key);
      if (hit) {
        e.preventDefault();
        if (hit.id === "highlight") setPickHighlight(true);
        else onAction(hit.id);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onAction, onDismiss]);

  const preview = selection.length > 80 ? `${selection.slice(0, 77).trim()}…` : selection;

  return (
    <div
      ref={wrapRef}
      style={style}
      role="toolbar"
      aria-label="Selection actions"
      className="animate-in fade-in-0 zoom-in-95 duration-150"
    >
      <div className="max-w-[min(560px,calc(100vw-16px))] overflow-hidden rounded-2xl border border-border/70 bg-background/95 shadow-2xl ring-1 ring-black/5 backdrop-blur">
        <div className="flex items-center gap-2 border-b bg-muted/40 px-3 py-1.5">
          <div className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground" title={selection}>
            <span className="font-medium text-foreground/80">Selected: </span>
            <span>"{preview}"</span>
          </div>
          <button
            onClick={onDismiss}
            className="grid h-6 w-6 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Close toolbar"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {pickHighlight ? (
          <div className="flex items-center gap-2 p-2">
            <span className="pl-1 text-xs font-medium text-muted-foreground">Highlight color</span>
            {(Object.keys(HIGHLIGHT_META) as HighlightColor[]).map((c) => (
              <button
                key={c}
                onClick={() => { onAction("highlight", c); setPickHighlight(false); }}
                title={HIGHLIGHT_META[c].label}
                aria-label={HIGHLIGHT_META[c].label}
                className="grid h-8 w-8 place-items-center rounded-full border-2 border-transparent transition hover:scale-110 hover:border-foreground/30"
                style={{ background: HIGHLIGHT_META[c].swatch }}
              />
            ))}
            <button
              onClick={() => setPickHighlight(false)}
              className="ml-auto text-xs text-muted-foreground hover:text-foreground"
            >
              Back
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-0.5 p-1.5">
            {ACTIONS.map((a) => {
              const Icon = a.icon;
              const primary = ["explain", "simplify", "translate", "summarize", "ask"].includes(a.id);
              return (
                <button
                  key={a.id}
                  onClick={() => {
                    if (a.id === "highlight") { setPickHighlight(true); return; }
                    onAction(a.id);
                  }}
                  title={`${a.hint} · ${a.short}`}
                  aria-label={a.label}
                  className={`group flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    primary
                      ? "text-foreground hover:bg-primary/10 hover:text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{a.label}</span>
                  <kbd className="ml-0.5 hidden rounded bg-muted px-1 text-[10px] font-mono text-muted-foreground/70 sm:inline group-hover:bg-background/70">
                    {a.short}
                  </kbd>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export const HIGHLIGHT_SWATCH: Record<HighlightColor, string> = {
  yellow: HIGHLIGHT_META.yellow.swatch,
  green:  HIGHLIGHT_META.green.swatch,
  blue:   HIGHLIGHT_META.blue.swatch,
  pink:   HIGHLIGHT_META.pink.swatch,
};
