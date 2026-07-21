// Slice 7 — Study Workspace Studio (desktop-only IDE for study).
// Left library rail · center tool workspace (tabbed, no reloads) ·
// right AI context panel · sticky session header. Mobile users see
// a friendly landing that links out to the standalone tool routes so
// the existing mobile experience is preserved.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  FileText, Layers, HelpCircle, Network, BookOpen, UploadCloud,
  Bookmark, Clock, Sparkles, Search, Pin, PinOff, X, Play, Pause,
  RotateCcw, Focus, MoreHorizontal, Columns2, Maximize2, Save,
  MessageSquare, Wand2, ArrowRight, Timer,
} from "lucide-react";
import { WorkspaceCard, SmartEmpty } from "@/components/workspace/card";
import { RamanContextPanel } from "@/components/raman/context-panel";
import { RamanSuggestedActions } from "@/components/raman/suggested-actions";
import { useRamanContext } from "@/lib/raman-context";
import { cn } from "@/lib/utils";

/* ─────────────── Types ─────────────── */

type ToolId = "notes" | "flashcards" | "quiz" | "mindmap" | "pdf";

type LibraryItem = {
  id: string;
  tool: ToolId;
  title: string;
  sub?: string;
  pinned?: boolean;
};

const TOOLS: Record<ToolId, { label: string; icon: LucideIcon; to: string; tint: string }> = {
  notes:      { label: "Notes",       icon: FileText,   to: "/notes/workspace",             tint: "text-sky-600 dark:text-sky-300" },
  flashcards: { label: "Flashcards",  icon: Layers,     to: "/ai/smart-flashcards",  tint: "text-emerald-600 dark:text-emerald-300" },
  quiz:       { label: "Quiz",        icon: HelpCircle, to: "/ai/quiz-generator",    tint: "text-amber-600 dark:text-amber-300" },
  mindmap:    { label: "Mind Map",    icon: Network,    to: "/mind-maps",         tint: "text-violet-600 dark:text-violet-300" },
  pdf:        { label: "PDF Reader",  icon: BookOpen,   to: "/ai/pdf",               tint: "text-rose-600 dark:text-rose-300" },
};

const LIBRARY_SECTIONS: Array<{ id: ToolId | "resources" | "uploads" | "bookmarks" | "recent"; label: string; icon: LucideIcon; to?: string }> = [
  { id: "notes",      label: "Notes",       icon: FileText },
  { id: "flashcards", label: "Flashcards",  icon: Layers },
  { id: "quiz",       label: "Quiz",        icon: HelpCircle },
  { id: "mindmap",    label: "Mind Maps",   icon: Network },
  { id: "pdf",        label: "PDFs",        icon: BookOpen },
  { id: "resources",  label: "Resources",   icon: Bookmark, to: "/library" },
  { id: "uploads",    label: "Uploads",     icon: UploadCloud, to: "/raman/uploads" },
  { id: "bookmarks",  label: "Bookmarks",   icon: Bookmark, to: "/bookmarks" },
  { id: "recent",     label: "Recent",      icon: Clock },
];

/* ─────────────── Persistence ─────────────── */

type StudioState = {
  tool: ToolId;
  split: boolean;
  splitTool: ToolId;
  activeId: string | null;
  pinned: string[];
  recent: LibraryItem[];
  focus: boolean;
};

const KEY = "studio:state:v1";

function loadState(): StudioState {
  const base: StudioState = {
    tool: "notes", split: false, splitTool: "flashcards",
    activeId: null, pinned: [], recent: [], focus: false,
  };
  if (typeof window === "undefined") return base;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? { ...base, ...(JSON.parse(raw) as Partial<StudioState>) } : base;
  } catch { return base; }
}

function useStudioState() {
  const [state, setState] = useState<StudioState>(loadState);
  useEffect(() => {
    try { window.localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* noop */ }
  }, [state]);
  return [state, setState] as const;
}

/* ─────────────── Study session timer ─────────────── */

function useSessionTimer() {
  const [running, setRunning] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const ref = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (!running) return;
    ref.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => { if (ref.current) clearInterval(ref.current); };
  }, [running]);
  const reset = useCallback(() => { setSeconds(0); setRunning(false); }, []);
  const fmt = (n: number) => `${String(Math.floor(n / 3600)).padStart(2, "0")}:${String(Math.floor((n % 3600) / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
  return { running, seconds, toggle: () => setRunning((v) => !v), reset, label: fmt(seconds) };
}

/* ─────────────── Session header ─────────────── */

function SessionHeader({ focus, onToggleFocus }: { focus: boolean; onToggleFocus: () => void }) {
  const { chapter, exam } = useRamanContext();
  const { running, label, toggle, reset } = useSessionTimer();
  return (
    <div className="sticky top-0 z-20 mb-4 flex items-center gap-3 rounded-2xl border border-border/60 bg-card/90 px-4 py-2.5 backdrop-blur">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <div className="grid size-8 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
          <Sparkles className="size-4" />
        </div>
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Study Session</div>
          <div className="truncate text-[13px] font-semibold text-foreground">
            {chapter?.label ?? exam?.short_name ?? exam?.name ?? "Untitled session"}
          </div>
        </div>
      </div>
      <div className="hidden md:flex items-center gap-1.5 rounded-xl border border-border/60 bg-background/60 px-2.5 py-1">
        <Timer className="size-3.5 text-muted-foreground" />
        <span className="font-mono text-[12px] font-semibold tabular-nums text-foreground">{label}</span>
        <button
          type="button"
          onClick={toggle}
          aria-label={running ? "Pause session" : "Start session"}
          className="ml-1 grid size-6 place-items-center rounded-md hover:bg-muted transition"
        >
          {running ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
        </button>
        <button
          type="button"
          onClick={reset}
          aria-label="Reset timer"
          className="grid size-6 place-items-center rounded-md hover:bg-muted transition"
        >
          <RotateCcw className="size-3.5" />
        </button>
      </div>
      <button
        type="button"
        onClick={onToggleFocus}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12px] font-semibold transition",
          focus ? "border-violet-500/60 bg-violet-500/10 text-violet-700 dark:text-violet-300" : "border-border/60 bg-background/60 hover:bg-muted",
        )}
      >
        <Focus className="size-3.5" /> {focus ? "Focus on" : "Focus mode"}
      </button>
    </div>
  );
}

/* ─────────────── Library rail ─────────────── */

function LibraryRail({
  active, onSelect, state, setState,
}: {
  active: ToolId;
  onSelect: (t: ToolId) => void;
  state: StudioState;
  setState: React.Dispatch<React.SetStateAction<StudioState>>;
}) {
  const [q, setQ] = useState("");
  const filtered = useMemo(
    () => LIBRARY_SECTIONS.filter((s) => s.label.toLowerCase().includes(q.toLowerCase())),
    [q],
  );
  return (
    <aside className="col-span-12 lg:col-span-3 xl:col-span-2 space-y-3">
      <div className="rounded-2xl border border-border/60 bg-card/70 p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search library"
            className="w-full rounded-lg bg-muted/50 pl-7 pr-2 py-1.5 text-[12px] placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/50"
          />
        </div>
        <nav className="mt-2 space-y-0.5">
          {filtered.map((s) => {
            const isTool = (Object.keys(TOOLS) as ToolId[]).includes(s.id as ToolId);
            const isActive = isTool && (s.id as ToolId) === active;
            const cls = cn(
              "group flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-[12px] font-medium text-left transition",
              isActive
                ? "bg-violet-500/10 text-violet-700 dark:text-violet-300"
                : "text-foreground/80 hover:bg-muted/60",
            );
            const inner = (
              <>
                <s.icon className="size-3.5" />
                <span className="flex-1 truncate">{s.label}</span>
              </>
            );
            if (isTool) {
              return (
                <button key={s.id} type="button" onClick={() => onSelect(s.id as ToolId)} className={cls}>
                  {inner}
                </button>
              );
            }
            return (
              <Link key={s.id} to={s.to!} className={cls}>
                {inner}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="rounded-2xl border border-border/60 bg-card/70 p-3">
        <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          <Pin className="size-3" /> Pinned
        </div>
        {state.pinned.length ? (
          <ul className="space-y-1">
            {state.pinned.slice(0, 5).map((p) => (
              <li key={p} className="flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[11px] hover:bg-muted/60">
                <FileText className="size-3 text-muted-foreground" />
                <span className="truncate flex-1">{p}</span>
                <button
                  type="button"
                  onClick={() => setState((s) => ({ ...s, pinned: s.pinned.filter((x) => x !== p) }))}
                  aria-label={`Unpin ${p}`}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <PinOff className="size-3" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[11px] text-muted-foreground">Pin your favorite files to keep them one click away.</p>
        )}
      </div>

      <div className="rounded-2xl border border-border/60 bg-card/70 p-3">
        <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          <Clock className="size-3" /> Recent
        </div>
        {state.recent.length ? (
          <ul className="space-y-1">
            {state.recent.slice(0, 6).map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => onSelect(r.tool)}
                  className="flex w-full items-center gap-1.5 rounded-md px-1.5 py-1 text-[11px] text-left hover:bg-muted/60"
                >
                  {(() => { const Icon = TOOLS[r.tool].icon; return <Icon className="size-3 text-muted-foreground" />; })()}
                  <span className="truncate flex-1">{r.title}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[11px] text-muted-foreground">Files you open will appear here.</p>
        )}
      </div>
    </aside>
  );
}

/* ─────────────── Tool surfaces (embedded, no page reload) ─────────────── */

function ToolTabs({ value, onChange }: { value: ToolId; onChange: (t: ToolId) => void }) {
  return (
    <div className="flex items-center gap-1 rounded-xl border border-border/60 bg-card/70 p-1">
      {(Object.keys(TOOLS) as ToolId[]).map((id) => {
        const t = TOOLS[id];
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold transition",
              active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <t.icon className={cn("size-3.5", active && t.tint)} />
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

function ToolSurface({ tool }: { tool: ToolId }) {
  const t = TOOLS[tool];
  const Icon = t.icon;
  const common = "min-h-[420px]";
  const suggestions: Record<ToolId, string[]> = {
    notes: ["Generate outline", "Simplify selection", "Translate", "Improve", "Add examples", "Export"],
    flashcards: ["Generate deck", "Start review", "Shuffle", "Export CSV"],
    quiz: ["Generate 10 questions", "Timed mode", "Explain answer", "Save to revision"],
    mindmap: ["Auto-expand", "Reorganize", "Regenerate", "Export PNG"],
    pdf: ["Highlight", "Ask about selection", "Summarize", "Generate notes", "Generate quiz"],
  };
  return (
    <div className={cn("rounded-2xl border border-border/60 bg-card/70 p-4", common)}>
      <div className="flex items-center justify-between gap-3 border-b border-border/50 pb-3 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <Icon className={cn("size-4", t.tint)} />
          <div className="text-[13px] font-semibold text-foreground truncate">Untitled {t.label.toLowerCase()}</div>
          <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
            <Save className="size-2.5" /> Saved
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Link
            to={t.to}
            className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-background/60 px-2 py-1 text-[11px] font-semibold hover:bg-muted transition"
          >
            <Maximize2 className="size-3" /> Open full studio
          </Link>
          <button type="button" aria-label="More" className="grid size-7 place-items-center rounded-md hover:bg-muted transition">
            <MoreHorizontal className="size-4" />
          </button>
        </div>
      </div>

      {/* Compact in-place workspace — real editors live at the linked full studios. */}
      {tool === "notes" ? (
        <div className="space-y-2">
          <input
            defaultValue=""
            placeholder="Title"
            className="w-full bg-transparent text-lg font-semibold placeholder:text-muted-foreground focus:outline-none"
          />
          <textarea
            placeholder="Start writing… /commands, math, diagrams supported in the full editor."
            className="w-full min-h-[300px] resize-y bg-transparent text-[13px] leading-relaxed placeholder:text-muted-foreground focus:outline-none"
          />
        </div>
      ) : tool === "flashcards" ? (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="rounded-xl border border-border/60 bg-background/60 p-3">
              <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Card {i}</div>
              <div className="mt-1 text-[13px] font-semibold text-foreground">Question preview</div>
              <div className="mt-1 text-[11px] text-muted-foreground">Tap to flip · SR due in 2d</div>
            </div>
          ))}
        </div>
      ) : tool === "quiz" ? (
        <div className="space-y-3">
          <div className="rounded-xl border border-border/60 bg-background/60 p-3">
            <div className="text-[12px] font-semibold text-foreground">Q1. Sample question preview</div>
            <ul className="mt-2 space-y-1.5">
              {["A", "B", "C", "D"].map((o) => (
                <li key={o}>
                  <button type="button" className="flex w-full items-center gap-2 rounded-md border border-border/60 bg-card/70 px-2 py-1.5 text-left text-[12px] hover:border-violet-400/60 transition">
                    <span className="font-semibold text-muted-foreground">{o}.</span> Option {o}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : tool === "mindmap" ? (
        <div className="grid place-items-center min-h-[300px] rounded-xl border border-dashed border-border/60 bg-muted/20 text-center">
          <div>
            <Network className="mx-auto size-8 text-violet-500" />
            <div className="mt-2 text-[13px] font-semibold">Interactive mind map</div>
            <div className="text-[11px] text-muted-foreground">Open the full studio to build and explore.</div>
          </div>
        </div>
      ) : (
        <SmartEmpty title="Open a PDF to start reading" hint="Upload a PDF or open one from your library." to="/raman/uploads" cta="Upload PDF" />
      )}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {suggestions[tool].map((s) => (
          <button
            key={s}
            type="button"
            className="rounded-full border border-border/60 bg-background/60 px-2.5 py-1 text-[11px] font-medium text-foreground/80 hover:border-violet-400/60 hover:bg-violet-500/5 hover:text-violet-700 dark:hover:text-violet-300 transition"
          >
            <Wand2 className="inline size-3 mr-1" /> {s}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ─────────────── AI context panel ─────────────── */

function AIContextPanel({ tool }: { tool: ToolId }) {
  return (
    <aside className="col-span-12 lg:col-span-3 space-y-3">
      <WorkspaceCard eyebrow="Raman" title="Study-aware assistant" icon={MessageSquare}>
        <RamanContextPanel compact />
        <div className="mt-3">
          <Link
            to="/raman/tutor"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:brightness-110 transition"
          >
            <MessageSquare className="size-3.5" /> Ask about this {TOOLS[tool].label.toLowerCase()}
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </WorkspaceCard>

      <WorkspaceCard eyebrow="Suggestions" title="Do more with this" icon={Sparkles}>
        <RamanSuggestedActions />
      </WorkspaceCard>

      <WorkspaceCard eyebrow="Cross-link" title="Related actions" icon={ArrowRight}>
        <ul className="space-y-1">
          {relatedFor(tool).map((r) => (
            <li key={r.label}>
              <Link
                to={r.to}
                className="group flex items-center gap-2 rounded-md border border-border/60 bg-card/50 px-2 py-1.5 text-[12px] hover:border-violet-400/60 hover:bg-violet-500/5 transition"
              >
                <r.icon className="size-3.5 text-violet-500" />
                <span className="flex-1 font-medium truncate">{r.label}</span>
                <ArrowRight className="size-3 text-muted-foreground group-hover:translate-x-0.5 transition" />
              </Link>
            </li>
          ))}
        </ul>
      </WorkspaceCard>
    </aside>
  );
}

function relatedFor(tool: ToolId): Array<{ label: string; to: string; icon: LucideIcon }> {
  const map: Record<ToolId, Array<{ label: string; to: string; icon: LucideIcon }>> = {
    notes:      [{ label: "Turn into flashcards", to: "/ai/smart-flashcards", icon: Layers }, { label: "Generate quiz", to: "/ai/quiz-generator", icon: HelpCircle }, { label: "Create mind map", to: "/mind-maps", icon: Network }],
    flashcards: [{ label: "Practice quiz", to: "/ai/quiz-generator", icon: HelpCircle }, { label: "See in notes", to: "/notes", icon: FileText }, { label: "Ask Raman", to: "/raman/tutor", icon: MessageSquare }],
    quiz:       [{ label: "Review PYQs", to: "/pyqs", icon: BookOpen }, { label: "Save to revision", to: "/revision", icon: Bookmark }, { label: "Create notes", to: "/notes/workspace", icon: FileText }],
    mindmap:    [{ label: "Convert to flashcards", to: "/ai/smart-flashcards", icon: Layers }, { label: "Draft notes", to: "/notes/workspace", icon: FileText }],
    pdf:        [{ label: "Generate notes", to: "/notes/workspace", icon: FileText }, { label: "Generate quiz", to: "/ai/quiz-generator", icon: HelpCircle }, { label: "Ask about selection", to: "/raman/tutor", icon: MessageSquare }],
  };
  return map[tool];
}

/* ─────────────── Public workspace ─────────────── */

export function StudioWorkspace() {
  const [state, setState] = useStudioState();
  const setTool = (t: ToolId) => setState((s) => ({ ...s, tool: t }));
  const setSplitTool = (t: ToolId) => setState((s) => ({ ...s, splitTool: t }));
  const toggleSplit = () => setState((s) => ({ ...s, split: !s.split }));
  const toggleFocus = () => setState((s) => ({ ...s, focus: !s.focus }));

  return (
    <div className="space-y-4">
      <SessionHeader focus={state.focus} onToggleFocus={toggleFocus} />

      <div className="grid grid-cols-12 gap-4">
        {!state.focus && (
          <LibraryRail active={state.tool} onSelect={setTool} state={state} setState={setState} />
        )}

        <section
          className={cn(
            "col-span-12 space-y-3",
            state.focus ? "lg:col-span-12" : "lg:col-span-6 xl:col-span-7",
          )}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <ToolTabs value={state.tool} onChange={setTool} />
            <button
              type="button"
              onClick={toggleSplit}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition",
                state.split ? "border-violet-500/60 bg-violet-500/10 text-violet-700 dark:text-violet-300" : "border-border/60 bg-background/60 hover:bg-muted",
              )}
              aria-pressed={state.split}
            >
              <Columns2 className="size-3.5" /> Split view
              {state.split ? <X className="size-3" /> : null}
            </button>
          </div>

          {state.split ? (
            <div className="grid gap-3 xl:grid-cols-2">
              <ToolSurface tool={state.tool} />
              <div className="space-y-2">
                <ToolTabs value={state.splitTool} onChange={setSplitTool} />
                <ToolSurface tool={state.splitTool} />
              </div>
            </div>
          ) : (
            <ToolSurface tool={state.tool} />
          )}
        </section>

        {!state.focus && <AIContextPanel tool={state.tool} />}
      </div>
    </div>
  );
}
