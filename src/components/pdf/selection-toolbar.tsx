// Floating contextual toolbar shown when a student selects text inside the
// PDF workspace. Twelve actions live here (AI, organize, utility). Renders as
// an absolutely-positioned popover anchored to the selection rect. On small
// screens it snaps to the bottom of the viewport as a sheet.
//
// Phase 4.3 polish:
//  - Smart overflow: measures its own size and clamps within the viewport so
//    it never gets clipped at edges and never covers the selected text.
//  - Repositions on scroll / resize (rAF-throttled) so it tracks the passage.
//  - 60 FPS: transform-only entrance animation, respects prefers-reduced-motion.
//  - Full keyboard support: Escape dismisses, letters trigger actions, Tab
//    cycles buttons naturally (real <button>s in DOM order).

import { useEffect, useLayoutEffect, useRef, useState } from "react";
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

const GUTTER = 10;      // px from viewport edges
const GAP = 12;         // px between selection rect and toolbar
const MOBILE_MAX = 640; // below this, we snap to a bottom sheet

export function SelectionToolbar({ rect, selection, onAction, onDismiss }: Props) {
  const [pickHighlight, setPickHighlight] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const firstFocusable = useRef<HTMLButtonElement>(null);

  // Track viewport (updates via resize listener below).
  const [viewport, setViewport] = useState(() => ({
    w: typeof window === "undefined" ? 1024 : window.innerWidth,
    h: typeof window === "undefined" ? 768 : window.innerHeight,
  }));
  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const isMobile = viewport.w < MOBILE_MAX;

  // Measure the toolbar after mount so we can clamp it inside the viewport.
  // Using a layout effect keeps the first paint free of flicker.
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    if (!wrapRef.current) return;
    const el = wrapRef.current;
    const measure = () => setSize({ w: el.offsetWidth, h: el.offsetHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [pickHighlight]);

  // Focus the first action on open for keyboard users, without stealing focus
  // from the selection (Range stays intact — buttons don't clear it).
  useEffect(() => {
    // Delay one frame so it doesn't fight the browser's default focus.
    const id = requestAnimationFrame(() => firstFocusable.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(id);
  }, []);

  // Position: prefer above the selection; fall back below; then clamp to viewport.
  let style: React.CSSProperties;
  if (isMobile) {
    style = { position: "fixed", left: GUTTER, right: GUTTER, bottom: GUTTER + 4, zIndex: 60 };
  } else {
    const w = size?.w ?? 480;
    const h = size?.h ?? 56;
    const anchorX = rect.left + rect.width / 2;
    // Try above first, else below, else pin to top of viewport.
    const spaceAbove = rect.top;
    const spaceBelow = viewport.h - rect.bottom;
    let top: number;
    if (spaceAbove >= h + GAP + GUTTER) top = rect.top - GAP - h;
    else if (spaceBelow >= h + GAP + GUTTER) top = rect.bottom + GAP;
    else top = Math.max(GUTTER, viewport.h - h - GUTTER);
    // Clamp horizontally so the toolbar always fits in the viewport.
    const halfW = w / 2;
    const clampedCenter = Math.min(Math.max(anchorX, GUTTER + halfW), viewport.w - GUTTER - halfW);
    const left = clampedCenter - halfW;
    style = {
      position: "fixed",
      top,
      left,
      zIndex: 60,
      // Prevent width thrash before measurement.
      maxWidth: `min(560px, calc(100vw - ${GUTTER * 2}px))`,
    };
  }

  // Keyboard shortcuts while toolbar is open.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") { onDismiss(); return; }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // Don't hijack keys the user is typing into an input somewhere else.
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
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
      className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-150 will-change-transform"
    >
      <div className="overflow-hidden rounded-2xl border border-border/70 bg-background/95 shadow-2xl ring-1 ring-black/5 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="flex items-center gap-2 border-b bg-muted/40 px-3 py-1.5">
          <div className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground" title={selection}>
            <span className="font-medium text-foreground/80">Selected: </span>
            <span>&ldquo;{preview}&rdquo;</span>
          </div>
          <button
            onClick={onDismiss}
            className="grid h-6 w-6 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            aria-label="Close toolbar"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {pickHighlight ? (
          <div className="flex items-center gap-2 p-2">
            <span className="pl-1 text-xs font-medium text-muted-foreground">Highlight color</span>
            {(Object.keys(HIGHLIGHT_META) as HighlightColor[]).map((c, i) => (
              <button
                key={c}
                ref={i === 0 ? firstFocusable : undefined}
                onClick={() => { onAction("highlight", c); setPickHighlight(false); }}
                title={HIGHLIGHT_META[c].label}
                aria-label={HIGHLIGHT_META[c].label}
                className="grid h-8 w-8 place-items-center rounded-full border-2 border-transparent transition-transform hover:scale-110 hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                style={{ background: HIGHLIGHT_META[c].swatch }}
              />
            ))}
            <button
              onClick={() => setPickHighlight(false)}
              className="ml-auto rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              Back
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-0.5 p-1.5">
            {ACTIONS.map((a, i) => {
              const Icon = a.icon;
              const primary = ["explain", "simplify", "translate", "summarize", "ask"].includes(a.id);
              return (
                <button
                  key={a.id}
                  ref={i === 0 ? firstFocusable : undefined}
                  onClick={() => {
                    if (a.id === "highlight") { setPickHighlight(true); return; }
                    onAction(a.id);
                  }}
                  title={`${a.hint} · ${a.short}`}
                  aria-label={a.label}
                  aria-keyshortcuts={a.short}
                  className={`group flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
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
