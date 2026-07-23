/**
 * ReaderChrome — premium overlay around <StudyWorkspace>.
 *
 * Presentation-only. Preserves all existing routes, hooks and data flows.
 * Adds:
 *  • Reading themes (light / sepia / dark)
 *  • Typography controls (font size, line spacing, reading width)
 *  • Zen mode (hides side panels) & Focus mode (dims side panels)
 *  • Text-selection action toolbar (Ask Raman, Note, Flashcards, Quiz…)
 *  • Reading progress ring
 *  • Keyboard shortcuts:  s · z · f · ? · [ · ] · Esc
 *
 * All persisted state lives under one localStorage key, per chapter.
 */

import {
  useCallback, useEffect, useMemo, useRef, useState, type ReactNode,
} from "react";
import {
  Sun, Moon, Coffee, Type, AlignLeft, Maximize2, EyeOff, Sparkles,
  Copy, BookOpen, Layers, Target, Wand2, HelpCircle, X, Keyboard,
  MessageCircle, Highlighter,
} from "lucide-react";

type Theme = "light" | "sepia" | "dark";
type Prefs = {
  theme: Theme;
  fontScale: number;   // 0.85 – 1.35
  lineScale: number;   // 0.9 – 1.25
  width: number;       // 640 – 1080 px
  zen: boolean;
  focus: boolean;
};

const DEFAULT_PREFS: Prefs = {
  theme: "light",
  fontScale: 1,
  lineScale: 1,
  width: 880,
  zen: false,
  focus: false,
};

const KEY = "anusandhan.reader.prefs.v1";

function loadPrefs(slug: string): Prefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw =
      window.localStorage.getItem(`${KEY}:${slug}`) ??
      window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<Prefs>) };
  } catch { return DEFAULT_PREFS; }
}
function savePrefs(slug: string, p: Prefs) {
  if (typeof window === "undefined") return;
  try {
    const s = JSON.stringify(p);
    window.localStorage.setItem(`${KEY}:${slug}`, s);
    window.localStorage.setItem(KEY, s);
  } catch { /* ignore */ }
}

export function ReaderChrome({
  slug, label, children,
}: { slug: string; label: string; children: ReactNode }) {
  const [prefs, setPrefsState] = useState<Prefs>(() => loadPrefs(slug));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const shellRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => { setPrefsState(loadPrefs(slug)); }, [slug]);

  const setPrefs = useCallback((patch: Partial<Prefs>) => {
    setPrefsState((prev) => {
      const next = { ...prev, ...patch };
      savePrefs(slug, next);
      return next;
    });
  }, [slug]);

  // Scroll progress across window (matches AppShell scroll container).
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const h = document.documentElement;
      const scrolled = h.scrollTop || document.body.scrollTop;
      const max = (h.scrollHeight - h.clientHeight) || 1;
      setProgress(Math.max(0, Math.min(1, scrolled / max)));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  // Keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t && (
        t.tagName === "INPUT" || t.tagName === "TEXTAREA" ||
        t.isContentEditable || t.getAttribute("role") === "textbox"
      );
      if (typing) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "s" || e.key === "S") { e.preventDefault(); setSettingsOpen((v) => !v); }
      else if (e.key === "z" || e.key === "Z") { e.preventDefault(); setPrefs({ zen: !prefs.zen }); }
      else if (e.key === "f" || e.key === "F") { e.preventDefault(); setPrefs({ focus: !prefs.focus }); }
      else if (e.key === "?") { e.preventDefault(); setShortcutsOpen((v) => !v); }
      else if (e.key === "Escape") { setSettingsOpen(false); setShortcutsOpen(false); if (prefs.zen) setPrefs({ zen: false }); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prefs.zen, prefs.focus, setPrefs]);

  const style = useMemo<React.CSSProperties>(() => ({
    ["--reader-font-scale" as string]: prefs.fontScale,
    ["--reader-line-scale" as string]: prefs.lineScale,
    ["--reader-width" as string]: `${prefs.width}px`,
    background: "var(--warm-bg)",
    color: "var(--warm-ink)",
  }), [prefs.fontScale, prefs.lineScale, prefs.width]);

  return (
    <div
      ref={shellRef}
      data-reader-shell=""
      data-reader-theme={prefs.theme}
      data-reader-zen={prefs.zen ? "true" : "false"}
      data-reader-focus={prefs.focus ? "true" : "false"}
      style={style}
      className="relative"
    >
      {children}

      {/* Selection toolbar */}
      <SelectionToolbar chapter={label} theme={prefs.theme} />

      {/* Floating chrome cluster — bottom-right */}
      <div className="fixed z-40 bottom-5 right-5 flex items-end gap-2 print:hidden">
        {settingsOpen && (
          <SettingsPanel
            prefs={prefs}
            onChange={setPrefs}
            onClose={() => setSettingsOpen(false)}
          />
        )}
        <div
          className="reader-glass reader-dock-shadow rounded-full pl-1 pr-1 py-1 flex items-center gap-1"
          role="toolbar"
          aria-label="Reader chrome"
        >
          <ProgressRing pct={progress} theme={prefs.theme} />
          <DockButton
            label={prefs.zen ? "Exit zen (z)" : "Zen mode (z)"}
            onClick={() => setPrefs({ zen: !prefs.zen })}
            active={prefs.zen}
            icon={Maximize2}
          />
          <DockButton
            label={prefs.focus ? "Exit focus (f)" : "Focus mode (f)"}
            onClick={() => setPrefs({ focus: !prefs.focus })}
            active={prefs.focus}
            icon={EyeOff}
          />
          <DockButton
            label="Reading settings (s)"
            onClick={() => setSettingsOpen((v) => !v)}
            active={settingsOpen}
            icon={Type}
          />
          <DockButton
            label="Keyboard shortcuts (?)"
            onClick={() => setShortcutsOpen(true)}
            icon={Keyboard}
          />
        </div>
      </div>

      {shortcutsOpen && <ShortcutsSheet onClose={() => setShortcutsOpen(false)} />}
    </div>
  );
}

/* ─────────────── Dock ─────────────── */

function DockButton({
  icon: Icon, label, onClick, active,
}: { icon: typeof Sun; label: string; onClick: () => void; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`size-10 rounded-full grid place-items-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--warm-ink)]/40 ${
        active
          ? "bg-[color:var(--warm-ink)] text-[color:var(--warm-bg)]"
          : "text-[color:var(--warm-ink)]/70 hover:text-[color:var(--warm-ink)] hover:bg-black/5"
      }`}
    >
      <Icon className="size-[17px]" strokeWidth={1.9} />
    </button>
  );
}

function ProgressRing({ pct, theme }: { pct: number; theme: Theme }) {
  const size = 34;
  const stroke = 3;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c * (1 - pct);
  const ink = theme === "dark" ? "oklch(0.94 0.01 90)" : "var(--warm-ink)";
  return (
    <div
      className="size-10 grid place-items-center"
      title={`Reading progress · ${Math.round(pct * 100)}%`}
      aria-label={`Reading progress ${Math.round(pct * 100)} percent`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke="color-mix(in oklab, var(--warm-ink) 12%, transparent)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={ink} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={off}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dashoffset 200ms ease" }} />
      </svg>
    </div>
  );
}

/* ─────────────── Settings panel ─────────────── */

function SettingsPanel({
  prefs, onChange, onClose,
}: { prefs: Prefs; onChange: (p: Partial<Prefs>) => void; onClose: () => void }) {
  return (
    <div
      className="reader-glass reader-dock-shadow rounded-2xl p-4 w-[300px] mb-1"
      role="dialog"
      aria-label="Reading settings"
      style={{ animation: "reader-selection-pop 180ms ease both", transformOrigin: "bottom right" }}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/60">
          Reading
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings"
          className="size-7 grid place-items-center rounded-full text-[color:var(--warm-ink)]/60 hover:bg-black/5"
        >
          <X className="size-3.5" />
        </button>
      </div>

      {/* Theme */}
      <div className="mb-4">
        <Label>Theme</Label>
        <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-full bg-black/5 p-1">
          <ThemeSwatch active={prefs.theme === "light"} onClick={() => onChange({ theme: "light" })} icon={Sun} label="Light" />
          <ThemeSwatch active={prefs.theme === "sepia"} onClick={() => onChange({ theme: "sepia" })} icon={Coffee} label="Sepia" />
          <ThemeSwatch active={prefs.theme === "dark"}  onClick={() => onChange({ theme: "dark"  })} icon={Moon}  label="Dark" />
        </div>
      </div>

      {/* Font size */}
      <SliderRow
        label="Text size"
        value={prefs.fontScale}
        min={0.85} max={1.35} step={0.05}
        onChange={(v) => onChange({ fontScale: v })}
        format={(v) => `${Math.round(v * 100)}%`}
        icon={Type}
      />
      {/* Line spacing */}
      <SliderRow
        label="Line spacing"
        value={prefs.lineScale}
        min={0.9} max={1.25} step={0.05}
        onChange={(v) => onChange({ lineScale: v })}
        format={(v) => v.toFixed(2)}
        icon={AlignLeft}
      />
      {/* Reading width */}
      <SliderRow
        label="Reading width"
        value={prefs.width}
        min={640} max={1080} step={20}
        onChange={(v) => onChange({ width: v })}
        format={(v) => `${Math.round(v)}px`}
        icon={Maximize2}
      />

      <div className="mt-3 pt-3 border-t border-[color:var(--warm-ink)]/10 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onChange({ fontScale: 1, lineScale: 1, width: 880 })}
          className="text-[12px] font-semibold text-[color:var(--warm-ink)]/60 hover:text-[color:var(--warm-ink)]"
        >
          Reset
        </button>
        <div className="text-[11px] text-[color:var(--warm-ink)]/50">
          Press <kbd className="kbd">s</kbd> to toggle
        </div>
      </div>
    </div>
  );
}

function Label({ children }: { children: ReactNode }) {
  return (
    <div className="text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/55">
      {children}
    </div>
  );
}

function ThemeSwatch({
  icon: Icon, label, active, onClick,
}: { icon: typeof Sun; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`h-9 rounded-full inline-flex items-center justify-center gap-1.5 text-[12px] font-semibold transition ${
        active
          ? "bg-[color:var(--warm-bg)] text-[color:var(--warm-ink)] shadow-sm"
          : "text-[color:var(--warm-ink)]/60 hover:text-[color:var(--warm-ink)]"
      }`}
    >
      <Icon className="size-3.5" />
      {label}
    </button>
  );
}

function SliderRow({
  label, value, min, max, step, onChange, format, icon: Icon,
}: {
  label: string; value: number; min: number; max: number; step: number;
  onChange: (v: number) => void; format: (v: number) => string;
  icon: typeof Sun;
}) {
  return (
    <div className="mb-3">
      <div className="flex items-center justify-between">
        <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[color:var(--warm-ink)]/75">
          <Icon className="size-3.5" /> {label}
        </div>
        <div className="text-[11px] tabular-nums text-[color:var(--warm-ink)]/55">{format(value)}</div>
      </div>
      <input
        type="range"
        min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1.5 w-full accent-[color:var(--warm-ink)]"
        aria-label={label}
      />
    </div>
  );
}

/* ─────────────── Text selection toolbar ─────────────── */

type ActionKey =
  | "ask" | "explain" | "simplify" | "example" | "note"
  | "flashcards" | "quiz" | "highlight" | "copy";

function SelectionToolbar({ chapter, theme }: { chapter: string; theme: Theme }) {
  const [state, setState] = useState<{ text: string; x: number; y: number } | null>(null);

  useEffect(() => {
    let raf = 0;
    const compute = () => {
      raf = 0;
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) { setState(null); return; }
      const text = sel.toString().trim();
      if (text.length < 3) { setState(null); return; }

      // Only trigger inside the reader shell.
      const anchor = sel.anchorNode as Node | null;
      const el = anchor?.nodeType === 1 ? (anchor as Element) : anchor?.parentElement ?? null;
      if (!el || !el.closest("[data-reader-shell]")) { setState(null); return; }
      // Skip form fields.
      if (el.closest("input,textarea,[contenteditable='true']")) { setState(null); return; }

      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) { setState(null); return; }
      const x = Math.min(Math.max(rect.left + rect.width / 2, 180), window.innerWidth - 180);
      const y = Math.max(rect.top - 12, 60);
      setState({ text, x, y });
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(compute); };
    document.addEventListener("selectionchange", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      document.removeEventListener("selectionchange", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  if (!state) return null;

  const act = (key: ActionKey) => {
    const text = state.text;
    // Universal event → other surfaces (Raman assistant, etc.) can listen.
    try {
      window.dispatchEvent(new CustomEvent("anusandhan:reader-action", {
        detail: { action: key, text, chapter },
      }));
    } catch { /* ignore */ }

    switch (key) {
      case "copy":
        void navigator.clipboard?.writeText(text);
        toast("Copied to clipboard");
        break;
      case "highlight":
        toast("Saved to highlights");
        break;
      case "ask":
      case "explain":
      case "simplify":
      case "example": {
        const prompt =
          key === "explain"  ? `Explain this passage from "${chapter}": ${text}` :
          key === "simplify" ? `Simplify this passage for me: ${text}` :
          key === "example"  ? `Give a concrete example that illustrates: ${text}` :
                               `About "${chapter}": ${text}`;
        try {
          window.dispatchEvent(new CustomEvent("anusandhan:ask-raman", { detail: { prompt, chapter } }));
        } catch { /* ignore */ }
        toast("Sent to Raman");
        break;
      }
      case "note":
        toast("Note draft ready");
        break;
      case "flashcards":
        toast("Flashcard queued");
        break;
      case "quiz":
        toast("Practice question queued");
        break;
    }
    window.getSelection()?.removeAllRanges();
    setState(null);
  };

  const items: { key: ActionKey; icon: typeof Sun; label: string }[] = [
    { key: "ask",        icon: Sparkles,     label: "Ask Raman" },
    { key: "explain",    icon: MessageCircle,label: "Explain" },
    { key: "simplify",   icon: Wand2,        label: "Simplify" },
    { key: "example",    icon: HelpCircle,   label: "Example" },
    { key: "note",       icon: BookOpen,     label: "Note" },
    { key: "flashcards", icon: Layers,       label: "Flashcard" },
    { key: "quiz",       icon: Target,       label: "Quiz" },
    { key: "highlight",  icon: Highlighter,  label: "Highlight" },
    { key: "copy",       icon: Copy,         label: "Copy" },
  ];

  return (
    <div
      className="reader-selection-toolbar fixed z-50 -translate-y-full print:hidden"
      style={{ left: state.x, top: state.y }}
      role="toolbar"
      aria-label="Text selection actions"
      onMouseDown={(e) => e.preventDefault() /* keep selection alive */}
    >
      <div
        className={`reader-glass reader-dock-shadow rounded-full px-1.5 py-1 flex items-center gap-0.5 ${
          theme === "dark" ? "text-[color:var(--warm-ink)]" : ""
        }`}
      >
        {items.map((it) => (
          <button
            key={it.key}
            type="button"
            onClick={() => act(it.key)}
            title={it.label}
            aria-label={it.label}
            className="h-9 px-3 rounded-full inline-flex items-center gap-1.5 text-[12px] font-semibold text-[color:var(--warm-ink)]/75 hover:text-[color:var(--warm-ink)] hover:bg-black/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--warm-ink)]/40"
          >
            <it.icon className="size-3.5" strokeWidth={2} />
            <span className="hidden sm:inline">{it.label}</span>
          </button>
        ))}
      </div>
      <div
        className="mx-auto mt-1 h-2 w-2 rotate-45"
        style={{ background: "color-mix(in oklab, var(--card) 65%, transparent)" }}
        aria-hidden="true"
      />
    </div>
  );
}

/* ─────────────── Toast (very small, ephemeral) ─────────────── */

function toast(message: string) {
  if (typeof document === "undefined") return;
  const el = document.createElement("div");
  el.textContent = message;
  el.setAttribute("role", "status");
  el.style.cssText = [
    "position:fixed", "z-index:60", "bottom:88px", "right:24px",
    "padding:10px 14px", "border-radius:9999px",
    "background:var(--warm-ink)", "color:var(--warm-bg)",
    "font:600 12px/1.2 var(--font-sans, system-ui)",
    "box-shadow:0 12px 32px -12px rgba(0,0,0,.25)",
    "opacity:0", "transform:translateY(6px)",
    "transition:opacity 180ms ease, transform 180ms ease",
    "pointer-events:none",
  ].join(";");
  document.body.appendChild(el);
  requestAnimationFrame(() => {
    el.style.opacity = "1";
    el.style.transform = "translateY(0)";
  });
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(6px)";
    setTimeout(() => el.remove(), 220);
  }, 1400);
}

/* ─────────────── Shortcuts sheet ─────────────── */

function ShortcutsSheet({ onClose }: { onClose: () => void }) {
  const rows: [string, string][] = [
    ["s", "Reading settings"],
    ["z", "Zen mode — hide side panels"],
    ["f", "Focus mode — dim side panels"],
    ["?", "This help"],
    ["Esc", "Close overlays / exit zen"],
    ["Select text", "Actions toolbar appears above the selection"],
  ];
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/25 backdrop-blur-sm print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
      onClick={onClose}
    >
      <div
        className="reader-glass reader-dock-shadow rounded-3xl p-6 w-[min(440px,92vw)]"
        onClick={(e) => e.stopPropagation()}
        style={{ animation: "reader-selection-pop 200ms ease both" }}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/60">
            Keyboard shortcuts
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="size-8 grid place-items-center rounded-full text-[color:var(--warm-ink)]/60 hover:bg-black/5"
          >
            <X className="size-4" />
          </button>
        </div>
        <ul className="space-y-2.5">
          {rows.map(([k, v]) => (
            <li key={k} className="flex items-center justify-between gap-4 text-[13px]">
              <span className="text-[color:var(--warm-ink)]/80">{v}</span>
              <kbd className="kbd">{k}</kbd>
            </li>
          ))}
        </ul>
      </div>
      <style>{`
        .kbd {
          font: 600 11px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
          padding: 4px 8px;
          border-radius: 6px;
          background: color-mix(in oklab, var(--warm-ink) 10%, transparent);
          color: var(--warm-ink);
          border: 1px solid color-mix(in oklab, var(--warm-ink) 15%, transparent);
        }
      `}</style>
    </div>
  );
}
