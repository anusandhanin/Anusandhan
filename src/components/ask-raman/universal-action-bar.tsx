// Ask Raman — Universal Action Bar.
// One primary bar under every assistant answer that turns the response into
// a learning workspace: generate Notes / Flashcards / Quiz / Mind Map /
// Infographic / Study Plan, save to Learning Memory, or bookmark. Buttons
// swap to "Open" when the artifact already exists for this message
// (avoiding duplicates) and expose Regenerate + Delete under a kebab.
import { memo, useCallback, useMemo, useState } from "react";
import {
  StickyNote, Layers, ListChecks, Network, ImageIcon, CalendarDays,
  BookMarked, Bookmark, ChevronDown, MoreHorizontal, RefreshCcw,
  Trash2, Loader2, Check, X, CheckSquare, Square,
} from "lucide-react";
import {
  type Artifact, type ArtifactKind, KIND_META, deleteArtifact,
} from "@/lib/ask-raman/artifacts";
import { generateArtifact, type GenerateContext } from "@/lib/ask-raman/generators";

type Kind = ArtifactKind;

type ActionSpec = {
  kind: Kind;
  label: string;
  Icon: typeof StickyNote;
  tone: string;
  ink: string;
};

const ACTIONS: ActionSpec[] = [
  { kind: "notes",       label: "Generate Notes",       Icon: StickyNote,  tone: "bg-amber-50 hover:bg-amber-100/60 dark:bg-amber-500/10",     ink: "text-amber-700 dark:text-amber-300" },
  { kind: "flashcards",  label: "Generate Flashcards",  Icon: Layers,      tone: "bg-sky-50 hover:bg-sky-100/60 dark:bg-sky-500/10",           ink: "text-sky-700 dark:text-sky-300" },
  { kind: "quiz",        label: "Generate Quiz",        Icon: ListChecks,  tone: "bg-rose-50 hover:bg-rose-100/60 dark:bg-rose-500/10",         ink: "text-rose-700 dark:text-rose-300" },
  { kind: "mindmap",     label: "Generate Mind Map",    Icon: Network,     tone: "bg-teal-50 hover:bg-teal-100/60 dark:bg-teal-500/10",         ink: "text-teal-700 dark:text-teal-300" },
  { kind: "infographic", label: "Generate Infographic", Icon: ImageIcon,   tone: "bg-indigo-50 hover:bg-indigo-100/60 dark:bg-indigo-500/10",   ink: "text-indigo-700 dark:text-indigo-300" },
  { kind: "plan",        label: "Add to Study Planner", Icon: CalendarDays, tone: "bg-emerald-50 hover:bg-emerald-100/60 dark:bg-emerald-500/10", ink: "text-emerald-700 dark:text-emerald-300" },
  { kind: "bookmark",    label: "Save to Memory",       Icon: BookMarked,  tone: "bg-slate-50 hover:bg-slate-100/60 dark:bg-slate-500/10",     ink: "text-slate-700 dark:text-slate-300" },
];

export type UniversalActionBarProps = {
  answer: string;
  question?: string;
  ctx: Omit<GenerateContext, "answer" | "question">;
  existing: Partial<Record<Kind, Artifact | null>>;
  onCreated: (a: Artifact) => void;
  onDeleted: (id: string) => void;
  onOpen: (a: Artifact) => void;
  onBookmark?: () => void; // hook into project-wide bookmark store
};

type Status = "idle" | "pending" | "done" | "error";

function UniversalActionBarImpl(props: UniversalActionBarProps) {
  const { answer, question, ctx, existing, onCreated, onDeleted, onOpen, onBookmark } = props;
  const [status, setStatus] = useState<Partial<Record<Kind, Status>>>({});
  const [openKebab, setOpenKebab] = useState<Kind | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<Kind>>(new Set());
  const [batchRunning, setBatchRunning] = useState(false);

  const runOne = useCallback(async (kind: Kind, regenerate = false) => {
    setStatus((p) => ({ ...p, [kind]: "pending" }));
    try {
      const artifact = await generateArtifact(kind, {
        ...ctx,
        answer,
        question,
      });
      if (kind === "bookmark") onBookmark?.();
      // If regenerating, delete the previous artifact for this message.
      if (regenerate) {
        const prev = existing[kind];
        if (prev && prev.id !== artifact.id) {
          deleteArtifact(prev.id);
          onDeleted(prev.id);
        }
      }
      onCreated(artifact);
      setStatus((p) => ({ ...p, [kind]: "done" }));
      setTimeout(() => setStatus((p) => ({ ...p, [kind]: "idle" })), 1600);
    } catch {
      setStatus((p) => ({ ...p, [kind]: "error" }));
      setTimeout(() => setStatus((p) => ({ ...p, [kind]: "idle" })), 2400);
    }
  }, [ctx, answer, question, existing, onCreated, onDeleted, onBookmark]);

  const runBatch = useCallback(async () => {
    if (batchRunning || selected.size === 0) return;
    setBatchRunning(true);
    for (const kind of Array.from(selected)) {
      if (existing[kind]) continue; // skip duplicates
      await runOne(kind);
    }
    setBatchRunning(false);
    setSelectMode(false);
    setSelected(new Set());
  }, [batchRunning, selected, existing, runOne]);

  const toggleSelect = (kind: Kind) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });
  };

  const progressSummary = useMemo(() => {
    const entries = Object.entries(status) as [Kind, Status][];
    return entries.filter(([, s]) => s === "pending" || s === "done" || s === "error");
  }, [status]);

  return (
    <section
      aria-label="Learning actions"
      className="mt-4 rounded-2xl border border-border/60 bg-card/50 p-3 sm:p-3.5 backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          Turn this into a resource
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => { setSelectMode((v) => !v); setSelected(new Set()); }}
            aria-pressed={selectMode}
            className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 ${selectMode ? "bg-brand-soft text-brand" : "text-muted-foreground hover:bg-muted"}`}
          >
            {selectMode ? <CheckSquare className="size-3.5" /> : <Square className="size-3.5" />} Select multiple
          </button>
          {selectMode && (
            <button
              type="button"
              onClick={runBatch}
              disabled={batchRunning || selected.size === 0}
              className="inline-flex items-center gap-1.5 text-[11px] px-3 py-1 rounded-full bg-brand text-brand-foreground font-semibold disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
            >
              {batchRunning ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
              Run ({selected.size})
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {ACTIONS.map((a) => {
          const s = status[a.kind] ?? "idle";
          const artifact = existing[a.kind] ?? null;
          const has = !!artifact;
          const isSelected = selected.has(a.kind);
          const Icon = a.Icon;
          const primaryLabel = has ? `Open ${KIND_META[a.kind].label}` : a.label;
          return (
            <div
              key={a.kind}
              className={`relative group rounded-xl border border-border/70 ${a.tone} ${isSelected ? "ring-2 ring-brand/60" : ""}`}
            >
              <button
                type="button"
                aria-label={primaryLabel}
                disabled={s === "pending"}
                onClick={() => {
                  if (selectMode) { toggleSelect(a.kind); return; }
                  if (has && artifact) onOpen(artifact);
                  else void runOne(a.kind);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 transition"
              >
                <span className={`size-8 shrink-0 rounded-lg bg-white/70 dark:bg-white/5 grid place-items-center ${a.ink}`}>
                  {s === "pending" ? <Loader2 className="size-4 animate-spin" strokeWidth={1.75} /> :
                    s === "done" ? <Check className="size-4" strokeWidth={2} /> :
                    s === "error" ? <X className="size-4" strokeWidth={2} /> :
                    <Icon className="size-4" strokeWidth={1.75} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] font-semibold text-foreground leading-tight truncate">
                    {has ? KIND_META[a.kind].label : a.label.replace(/^Generate /, "")}
                  </span>
                  <span className="block text-[10.5px] text-muted-foreground mt-0.5">
                    {s === "pending" ? "Working…" :
                     s === "error" ? "Try again" :
                     has ? "Open · Regenerate" : "One tap"}
                  </span>
                </span>
                {has && !selectMode && <ChevronDown className="size-3.5 text-muted-foreground" />}
              </button>
              {has && !selectMode && (
                <div className="absolute right-1.5 top-1/2 -translate-y-1/2">
                  <button
                    type="button"
                    aria-label={`More ${KIND_META[a.kind].label} actions`}
                    onClick={(e) => { e.stopPropagation(); setOpenKebab((k) => k === a.kind ? null : a.kind); }}
                    className="size-7 grid place-items-center rounded-lg hover:bg-white/70 dark:hover:bg-white/10 text-muted-foreground"
                  >
                    <MoreHorizontal className="size-3.5" />
                  </button>
                  {openKebab === a.kind && artifact && (
                    <div
                      role="menu"
                      className="absolute right-0 top-full mt-1 min-w-[160px] bg-card border border-border rounded-xl shadow-lg py-1 z-20 text-[12.5px]"
                      onMouseLeave={() => setOpenKebab(null)}
                    >
                      <button role="menuitem" onClick={() => { setOpenKebab(null); onOpen(artifact); }} className="w-full text-left px-3 py-1.5 hover:bg-muted flex items-center gap-2">
                        <ChevronDown className="size-3.5 -rotate-90" /> Open
                      </button>
                      <button role="menuitem" onClick={() => { setOpenKebab(null); void runOne(a.kind, true); }} className="w-full text-left px-3 py-1.5 hover:bg-muted flex items-center gap-2">
                        <RefreshCcw className="size-3.5" /> Regenerate
                      </button>
                      <button role="menuitem" onClick={() => { setOpenKebab(null); deleteArtifact(artifact.id); onDeleted(artifact.id); }} className="w-full text-left px-3 py-1.5 hover:bg-muted text-rose-600 flex items-center gap-2">
                        <Trash2 className="size-3.5" /> Delete
                      </button>
                    </div>
                  )}
                </div>
              )}
              {/* Standard bookmark: also invoke project-wide bookmark store */}
              {a.kind === "bookmark" && !has && s === "idle" && (
                <Bookmark aria-hidden className="hidden" />
              )}
            </div>
          );
        })}
      </div>

      {/* Progress feedback strip */}
      {progressSummary.length > 0 && (
        <ul aria-live="polite" className="mt-3 flex flex-wrap gap-1.5">
          {progressSummary.map(([kind, s]) => (
            <li key={kind} className={`inline-flex items-center gap-1.5 text-[11px] px-2 py-1 rounded-full ${
              s === "done" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300" :
              s === "error" ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300" :
              "bg-brand-soft text-brand"
            }`}>
              {s === "pending" ? <Loader2 className="size-3 animate-spin" /> :
               s === "done" ? <Check className="size-3" /> :
               <X className="size-3" />}
              {KIND_META[kind].label}
              <span className="opacity-70">
                {s === "pending" ? "…" : s === "done" ? "ready" : "failed"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export const UniversalActionBar = memo(UniversalActionBarImpl);
