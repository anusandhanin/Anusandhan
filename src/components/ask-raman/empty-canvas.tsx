import { memo, useMemo, useState, useCallback, useRef, useEffect } from "react";
import {
  BookOpen, FileText, Layers, Sparkle, HelpCircle, ScrollText,
  Network, Image as ImageIcon, FileSearch, Target, Languages, RotateCcw,
  Camera, ImagePlus, ClipboardPaste, MessageSquare, Pin, PinOff,
  Pencil, Trash2, Search, ChevronRight, Check, X, UploadCloud,
} from "lucide-react";

/* ---------- Types ---------- */

export type EmptyThread = {
  id: string;
  title: string;
  subject?: string | null;
  updatedAt?: number;
  resourceCount?: number;
  pinned?: boolean;
};

export type EmptyUpload = {
  id: string;
  name: string;
  kind: "pdf" | "image" | "notes" | "slides" | "doc";
  updatedAt?: number;
};

export type ContinueItem = {
  id: string;
  topic: string;
  subject: string;
  lastOpened?: string;
  progress?: number; // 0-100
  prompt: string;
};

export type EmptyCanvasProps = {
  chapter?: string;
  exam?: string;
  threads: EmptyThread[];
  uploads?: EmptyUpload[];
  continueItems?: ContinueItem[];
  onPickPrompt: (prompt: string) => void;
  onOpenThread: (id: string) => void;
  onPinThread: (id: string) => void;
  onRenameThread: (id: string, title: string) => void;
  onDeleteThread: (id: string) => void;
  onPickChip: (topic: string) => void;
  onUploadClick: (kind: "pdf" | "image" | "doc" | "camera" | "paste") => void;
  onDropFiles?: (files: File[]) => void;
};

/* ---------- Prompt gallery data ---------- */

type Prompt = {
  key: string;
  label: string;
  hint: string;
  prompt: string;
  Icon: typeof BookOpen;
  tone: string;   // background tone
  ring: string;   // hover ring tone
  ink: string;    // icon tone
};

const PROMPTS: Prompt[] = [
  { key: "explain",  label: "Explain a Concept",  hint: "Clear, exam-ready",       prompt: "Explain a concept in depth with an example I can remember.", Icon: BookOpen,   tone: "bg-blue-50 dark:bg-blue-500/10",     ring: "hover:ring-blue-200/70",    ink: "text-blue-600" },
  { key: "solve",    label: "Solve a Question",   hint: "Step-by-step",            prompt: "Solve this question step-by-step and explain each step.",      Icon: HelpCircle, tone: "bg-emerald-50 dark:bg-emerald-500/10", ring: "hover:ring-emerald-200/70", ink: "text-emerald-600" },
  { key: "notes",    label: "Generate Notes",     hint: "Structured & tidy",       prompt: "Generate detailed structured notes on a topic I choose.",       Icon: ScrollText, tone: "bg-amber-50 dark:bg-amber-500/10",   ring: "hover:ring-amber-200/70",   ink: "text-amber-600" },
  { key: "flash",    label: "Create Flashcards",  hint: "Ready to revise",         prompt: "Create 10 spaced-repetition flashcards on a topic I choose.",   Icon: Layers,     tone: "bg-sky-50 dark:bg-sky-500/10",       ring: "hover:ring-sky-200/70",     ink: "text-sky-600" },
  { key: "quiz",     label: "Generate Quiz",      hint: "Test your recall",        prompt: "Generate a 10-question quiz with answers on a topic I choose.", Icon: Target,     tone: "bg-rose-50 dark:bg-rose-500/10",     ring: "hover:ring-rose-200/70",    ink: "text-rose-600" },
  { key: "mindmap",  label: "Generate Mind Map",  hint: "See the big picture",     prompt: "Generate a mind map outline for a topic I choose.",             Icon: Network,    tone: "bg-teal-50 dark:bg-teal-500/10",     ring: "hover:ring-teal-200/70",    ink: "text-teal-600" },
  { key: "info",     label: "Generate Infographic", hint: "Visual summary",        prompt: "Design an infographic summary I can use to revise a topic.",    Icon: ImageIcon,  tone: "bg-indigo-50 dark:bg-indigo-500/10", ring: "hover:ring-indigo-200/70",  ink: "text-indigo-600" },
  { key: "pdf",      label: "Summarize PDF",      hint: "Upload and go",           prompt: "Summarize the PDF I upload into structured revision notes.",    Icon: FileText,   tone: "bg-slate-50 dark:bg-slate-500/10",   ring: "hover:ring-slate-200/70",   ink: "text-slate-600" },
  { key: "pyq",      label: "Analyze PYQs",       hint: "Spot the patterns",       prompt: "Analyze recent PYQs on a topic and highlight repeated patterns.", Icon: FileSearch, tone: "bg-blue-50 dark:bg-blue-500/10",   ring: "hover:ring-blue-200/70",    ink: "text-blue-600" },
  { key: "plan",     label: "Create Study Plan",  hint: "Weekly game plan",        prompt: "Create a focused 7-day study plan for a topic I choose.",       Icon: ClipboardPaste, tone: "bg-emerald-50 dark:bg-emerald-500/10", ring: "hover:ring-emerald-200/70", ink: "text-emerald-600" },
  { key: "translate",label: "Translate Notes",    hint: "In your language",        prompt: "Translate a passage of notes into simple Hindi and English.",   Icon: Languages,  tone: "bg-amber-50 dark:bg-amber-500/10",   ring: "hover:ring-amber-200/70",   ink: "text-amber-600" },
  { key: "revise",   label: "Revise This Topic",  hint: "5-minute recap",          prompt: "Give me a 5-minute revision on a topic with key points and traps.", Icon: RotateCcw, tone: "bg-sky-50 dark:bg-sky-500/10",     ring: "hover:ring-sky-200/70",     ink: "text-sky-600" },
];

const SUGGESTED_CHIPS = [
  "Ohm's Law",
  "Acid & Base",
  "Indian Constitution",
  "Photosynthesis",
  "Thermodynamics",
  "Probability",
  "Environmental Chemistry",
  "Current Affairs",
];

const UPLOAD_BUTTONS: { key: EmptyCanvasProps["onUploadClick"] extends (k: infer K) => void ? K : never; label: string; Icon: typeof Camera }[] = [
  { key: "pdf",    label: "PDF",         Icon: FileText },
  { key: "image",  label: "Image",       Icon: ImagePlus },
  { key: "doc",    label: "DOCX / PPT",  Icon: ScrollText },
  { key: "paste",  label: "Paste Image", Icon: ClipboardPaste },
  { key: "camera", label: "Camera",      Icon: Camera },
];

/* ---------- Illustration (lightweight SVG, reduced-motion aware) ---------- */

const Illustration = memo(function Illustration() {
  return (
    <div className="relative mx-auto h-32 w-32 sm:h-36 sm:w-36" aria-hidden>
      <svg viewBox="0 0 160 160" className="absolute inset-0 h-full w-full">
        <defs>
          <radialGradient id="raman-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="hsl(var(--brand) / 0.28)" />
            <stop offset="60%" stopColor="hsl(var(--brand) / 0.06)" />
            <stop offset="100%" stopColor="transparent" />
          </radialGradient>
        </defs>
        <circle cx="80" cy="80" r="70" fill="url(#raman-glow)" />
        {/* Constellation lines */}
        <g stroke="hsl(var(--brand) / 0.35)" strokeWidth="0.75" fill="none" strokeLinecap="round">
          <line x1="80" y1="80" x2="28" y2="46" />
          <line x1="80" y1="80" x2="130" y2="42" />
          <line x1="80" y1="80" x2="34" y2="118" />
          <line x1="80" y1="80" x2="128" y2="124" />
          <line x1="80" y1="80" x2="80" y2="16" />
        </g>
        {/* Nodes */}
        <g>
          {[
            [28, 46], [130, 42], [34, 118], [128, 124], [80, 16],
          ].map(([x, y], i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r="3.2"
              fill="hsl(var(--brand))"
              className="motion-safe:animate-pulse"
              style={{ animationDelay: `${i * 240}ms`, animationDuration: "3.6s" }}
            />
          ))}
        </g>
        {/* Center orb — the Raman spark */}
        <g className="motion-safe:animate-[floatY_5s_ease-in-out_infinite]">
          <circle cx="80" cy="80" r="16" fill="hsl(var(--card))" stroke="hsl(var(--brand) / 0.35)" />
          <circle cx="80" cy="80" r="6" fill="hsl(var(--brand))" />
        </g>
      </svg>
      <style>{`@keyframes floatY { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-6px) } }`}</style>
    </div>
  );
});

/* ---------- Main ---------- */

function timeAgo(ts?: number) {
  if (!ts) return "";
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24); if (d < 7) return `${d}d ago`;
  return new Date(ts).toLocaleDateString();
}

function EmptyCanvasImpl(props: EmptyCanvasProps) {
  const {
    chapter, exam, threads, uploads = [], continueItems = [],
    onPickPrompt, onOpenThread, onPinThread, onRenameThread, onDeleteThread,
    onPickChip, onUploadClick, onDropFiles,
  } = props;

  const [query, setQuery] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);

  const filteredThreads = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? threads.filter((t) => t.title.toLowerCase().includes(q) || (t.subject ?? "").toLowerCase().includes(q)) : threads;
    return [...list].sort((a, b) => (Number(!!b.pinned) - Number(!!a.pinned)) || ((b.updatedAt ?? 0) - (a.updatedAt ?? 0))).slice(0, 6);
  }, [threads, query]);

  const hasHistory = threads.length > 0;
  const hasContinue = continueItems.length > 0;
  const hasUploads = uploads.length > 0;

  const onGridKeyDown = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = gridRef.current?.querySelectorAll<HTMLButtonElement>("[data-prompt-card]");
    if (!items || !items.length) return;
    const idx = Array.from(items).findIndex((el) => el === document.activeElement);
    if (idx < 0) return;
    const cols = window.innerWidth >= 1024 ? 4 : window.innerWidth >= 640 ? 3 : 2;
    let next = idx;
    if (e.key === "ArrowRight") next = Math.min(items.length - 1, idx + 1);
    else if (e.key === "ArrowLeft") next = Math.max(0, idx - 1);
    else if (e.key === "ArrowDown") next = Math.min(items.length - 1, idx + cols);
    else if (e.key === "ArrowUp") next = Math.max(0, idx - cols);
    else return;
    e.preventDefault();
    items[next].focus();
  }, []);

  const startRename = (t: EmptyThread) => { setRenamingId(t.id); setRenameValue(t.title); };
  const commitRename = () => {
    if (renamingId) onRenameThread(renamingId, renameValue.trim() || "Untitled");
    setRenamingId(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setRenamingId(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div
      className={`py-4 sm:py-6 transition ${dragOver ? "ring-2 ring-brand/40 rounded-3xl" : ""}`}
      onDragOver={(e) => { if (onDropFiles) { e.preventDefault(); setDragOver(true); } }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        if (!onDropFiles) return;
        e.preventDefault();
        setDragOver(false);
        const files = Array.from(e.dataTransfer.files || []);
        if (files.length) onDropFiles(files);
      }}
    >
      {/* Welcome */}
      <div className="text-center max-w-2xl mx-auto motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500">
        <Illustration />
        <h2 className="mt-4 font-heading text-[24px] sm:text-[28px] font-semibold tracking-tight text-foreground">
          What would you like to learn today?
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
          Ask questions, upload study material, solve doubts, or generate complete study
          resources with Raman.
        </p>
        {(chapter || exam) && (
          <p className="mt-3 text-[12.5px] text-muted-foreground/90">
            {chapter && <>You're on <span className="font-semibold text-foreground">{chapter}</span></>}
            {exam && <> · {exam}</>}
          </p>
        )}
      </div>

      {/* Continue Learning */}
      {hasContinue && (
        <section className="mt-10 max-w-4xl mx-auto" aria-label="Continue learning">
          <div className="flex items-center justify-between mb-3 px-1">
            <h3 className="text-[13px] font-semibold uppercase tracking-widest text-muted-foreground">Continue Learning</h3>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {continueItems.slice(0, 4).map((c, i) => (
              <button
                key={c.id}
                onClick={() => onPickPrompt(c.prompt)}
                className="group text-left bg-card border border-border/70 rounded-2xl p-4 hover:border-brand/40 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_-18px_rgba(15,23,42,0.28)] transition duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2"
                style={{ animationDelay: `${i * 60}ms` }}
                aria-label={`Continue ${c.topic} in ${c.subject}`}
              >
                <div className="text-[11px] font-semibold uppercase tracking-wider text-brand">{c.subject}</div>
                <div className="mt-1 font-semibold text-[15px] leading-snug text-foreground line-clamp-2">{c.topic}</div>
                <div className="mt-2 text-[11.5px] text-muted-foreground">{c.lastOpened || "recently"}</div>
                {typeof c.progress === "number" && (
                  <div className="mt-3 h-1.5 rounded-full bg-muted overflow-hidden" aria-label={`${c.progress}% complete`}>
                    <div className="h-full bg-brand" style={{ width: `${Math.max(0, Math.min(100, c.progress))}%` }} />
                  </div>
                )}
                <div className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold text-brand">
                  Resume <ChevronRight className="size-3.5 group-hover:translate-x-0.5 transition" />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Prompt Gallery */}
      <section className="mt-10 max-w-5xl mx-auto" aria-label="Prompt gallery">
        <div className="flex items-center justify-between mb-3 px-1">
          <h3 className="text-[13px] font-semibold uppercase tracking-widest text-muted-foreground">Start with a prompt</h3>
          <span className="hidden sm:inline text-[11px] text-muted-foreground">Use arrow keys · Enter to launch</span>
        </div>
        <div
          ref={gridRef}
          onKeyDown={onGridKeyDown}
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3"
          role="listbox"
          aria-label="Prepared prompts"
        >
          {PROMPTS.map((p, i) => {
            const Icon = p.Icon;
            return (
              <button
                key={p.key}
                data-prompt-card
                role="option"
                aria-selected={false}
                onClick={() => onPickPrompt(p.prompt)}
                className={`group text-left bg-card border border-border/70 rounded-2xl p-3.5 sm:p-4 transition duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-[0_10px_26px_-18px_rgba(15,23,42,0.28)] hover:ring-2 ${p.ring} focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1`}
                style={{ animationDelay: `${i * 40}ms` }}
              >
                <div className={`size-10 rounded-xl grid place-items-center mb-2.5 ${p.tone} ${p.ink} transition group-hover:scale-[1.05]`}>
                  <Icon className="size-[18px]" strokeWidth={1.75} />
                </div>
                <div className="font-semibold text-[13.5px] leading-tight text-foreground">{p.label}</div>
                <div className="mt-1 text-[11.5px] text-muted-foreground">{p.hint}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Conversations */}
      {hasHistory && (
        <section className="mt-10 max-w-4xl mx-auto" aria-label="Recent conversations">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-1">
            <h3 className="text-[13px] font-semibold uppercase tracking-widest text-muted-foreground">Recent conversations</h3>
            <label className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                aria-label="Search recent conversations"
                className="pl-8 pr-2 py-1.5 rounded-lg bg-muted text-xs outline-none focus:ring-2 focus:ring-brand w-44"
              />
            </label>
          </div>
          <ul className="grid sm:grid-cols-2 gap-2.5">
            {filteredThreads.map((t, i) => (
              <li
                key={t.id}
                className="group bg-card border border-border/70 rounded-2xl p-3.5 hover:border-brand/30 transition motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1"
                style={{ animationDelay: `${i * 40}ms` }}
              >
                <div className="flex items-start gap-3">
                  <div className="size-9 shrink-0 rounded-xl bg-brand-soft text-brand grid place-items-center">
                    <MessageSquare className="size-4" strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0 flex-1">
                    {renamingId === t.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          autoFocus
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onBlur={commitRename}
                          onKeyDown={(e) => { if (e.key === "Enter") commitRename(); }}
                          className="flex-1 min-w-0 bg-background border border-border rounded-lg px-2 py-1 text-[13px] outline-none focus:ring-2 focus:ring-brand"
                          aria-label={`Rename ${t.title}`}
                        />
                        <button onClick={commitRename} className="size-7 grid place-items-center rounded-lg hover:bg-muted" aria-label="Save name">
                          <Check className="size-3.5" />
                        </button>
                        <button onClick={() => setRenamingId(null)} className="size-7 grid place-items-center rounded-lg hover:bg-muted" aria-label="Cancel rename">
                          <X className="size-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => onOpenThread(t.id)}
                        className="text-left w-full"
                        aria-label={`Continue ${t.title}`}
                      >
                        <div className="font-semibold text-[14px] leading-snug text-foreground line-clamp-1">{t.title}</div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-muted-foreground">
                          {t.subject && <span className="font-medium text-foreground/80">{t.subject}</span>}
                          {t.subject && <span aria-hidden>·</span>}
                          <span>{timeAgo(t.updatedAt)}</span>
                          {typeof t.resourceCount === "number" && t.resourceCount > 0 && (
                            <>
                              <span aria-hidden>·</span>
                              <span>{t.resourceCount} resource{t.resourceCount === 1 ? "" : "s"}</span>
                            </>
                          )}
                        </div>
                      </button>
                    )}
                  </div>
                  {renamingId !== t.id && (
                    <div className="flex items-center opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition">
                      <button onClick={() => onPinThread(t.id)} className="size-7 grid place-items-center rounded-lg hover:bg-muted" aria-label={t.pinned ? `Unpin ${t.title}` : `Pin ${t.title}`}>
                        {t.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
                      </button>
                      <button onClick={() => startRename(t)} className="size-7 grid place-items-center rounded-lg hover:bg-muted" aria-label={`Rename ${t.title}`}>
                        <Pencil className="size-3.5" />
                      </button>
                      <button onClick={() => onDeleteThread(t.id)} className="size-7 grid place-items-center rounded-lg hover:bg-muted" aria-label={`Delete ${t.title}`}>
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </li>
            ))}
            {filteredThreads.length === 0 && (
              <li className="text-center text-xs text-muted-foreground py-6 sm:col-span-2">No matches for "{query}".</li>
            )}
          </ul>
        </section>
      )}

      {/* Recent Uploads */}
      {hasUploads && (
        <section className="mt-10 max-w-4xl mx-auto" aria-label="Recent study material">
          <h3 className="text-[13px] font-semibold uppercase tracking-widest text-muted-foreground mb-3 px-1">Recent study material</h3>
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {uploads.slice(0, 6).map((u) => (
              <li key={u.id} className="bg-card border border-border/70 rounded-2xl p-3.5 flex items-center gap-3">
                <div className="size-9 rounded-xl bg-muted grid place-items-center text-muted-foreground">
                  {u.kind === "image" ? <ImageIcon className="size-4" /> : <FileText className="size-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-[13.5px] leading-tight truncate">{u.name}</div>
                  <div className="text-[11px] text-muted-foreground">{u.kind.toUpperCase()} · {timeAgo(u.updatedAt)}</div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Suggested chips — only when no history */}
      {!hasHistory && (
        <section className="mt-10 max-w-3xl mx-auto text-center" aria-label="Suggested topics">
          <h3 className="text-[13px] font-semibold uppercase tracking-widest text-muted-foreground mb-3">Or try a topic</h3>
          <div className="flex flex-wrap gap-2 justify-center">
            {SUGGESTED_CHIPS.map((chip) => (
              <button
                key={chip}
                onClick={() => onPickChip(chip)}
                className="px-3 py-1.5 rounded-full text-[12.5px] font-medium bg-muted/70 text-foreground hover:bg-brand-soft hover:text-brand transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
              >
                {chip}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Upload zone */}
      <section className="mt-10 max-w-3xl mx-auto" aria-label="Upload study material">
        <div className="bg-card/60 border border-dashed border-border rounded-3xl p-5 text-center">
          <div className="inline-flex items-center gap-2 text-[12px] text-muted-foreground">
            <UploadCloud className="size-4" strokeWidth={1.75} />
            <span>Drag & drop a file here, or choose:</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 justify-center">
            {UPLOAD_BUTTONS.map(({ key, label, Icon }) => (
              <button
                key={key as string}
                onClick={() => onUploadClick(key as any)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium bg-muted hover:bg-brand-soft hover:text-brand hover:scale-[1.02] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
                aria-label={`Upload ${label}`}
              >
                <Icon className="size-3.5" strokeWidth={1.75} /> {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Screen-reader hint */}
      <p className="sr-only">
        Tip: press Tab to move between actions, arrow keys inside the prompt gallery,
        Enter to launch, and Escape to dismiss overlays.
      </p>
      <Sparkle className="hidden" aria-hidden />
    </div>
  );
}

export const EmptyCanvas = memo(EmptyCanvasImpl);
