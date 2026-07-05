// Phase 28 — AI Study Workspace.
// Front-end only: a collapsible companion panel that appears alongside every
// Raman conversation surface (Tutor, Doubt Solver, Nova, Mentor, PDF Ask,
// Flashcards, Quiz). Reads local artifacts saved by earlier phases (diagram
// history, bookmarks, notes) and reuses the existing `raman:action` event
// pipeline for every "continue learning" button — no backend, prompts,
// persona, streaming, DB, or lesson engine changes.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import {
  BookOpen, Image as ImageIcon, Film, StickyNote, Layers, HelpCircle,
  Network, Package, BarChart3, Bookmark, CalendarClock, PanelRightClose,
  PanelRightOpen, ChevronDown, ChevronRight, Sparkles, X,
  Play, CheckCircle2, SkipForward, Flame, Trophy, Coffee,
} from "lucide-react";

// ————————————————————————————————————————————————
// Local storage keys (shared with Phase 27 diagram history)
// ————————————————————————————————————————————————
const DIAGRAM_KEY = "raman:diagram-history:v1";
const BOOKMARK_KEY = "raman:workspace-bookmarks:v1";
const NOTES_KEY = "raman:workspace-notes:v1";
const PROGRESS_KEY = "raman:workspace-progress:v1";
const OPEN_KEY = "raman:workspace-open:v1";
const MISSION_KEY = "raman:mission:v1";
const MISSION_HISTORY_KEY = "raman:mission-history:v1";

type Diagram = { id: string; title: string; svg: string; date: number };
type Bookmark = { id: string; text: string; date: number };
type NoteBlob = { updatedAt: number; text: string };
type Progress = { messages: number; diagrams: number; actions: number; lastAt: number };
type TaskStatus = "pending" | "active" | "completed" | "skipped";
type Task = { id: string; label: string; prompt: string; minutes: number; purpose: "Learn" | "Practice" | "Revise" | "Remember" | "Challenge"; status: TaskStatus };
type Mission = { id: string; type: string; startedAt: number; tasks: Task[]; totalMinutes: number };
type MissionRecord = { id: string; type: string; date: number; completed: number; total: number; minutes: number };

const AI_ROUTES = ["/ai/", "/mentor", "/quiz"];

function readJson<T>(key: string, fallback: T): T {
  try {
    if (typeof window === "undefined") return fallback;
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}
function writeJson(key: string, val: unknown) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* */ }
}

function dispatchAction(prompt: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("raman:action", { detail: prompt }));
}

// ————————————————————————————————————————————————
// Root component (mounted globally in _authenticated layout)
// ————————————————————————————————————————————————
export function StudyWorkspace() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const visible = useMemo(() => AI_ROUTES.some((p) => pathname.startsWith(p)), [pathname]);

  const [open, setOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(OPEN_KEY) !== "false";
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => { writeJson(OPEN_KEY, open); }, [open]);

  if (!visible) return null;

  return (
    <>
      {/* Floating toggle (desktop + mobile) */}
      <button
        type="button"
        onClick={() => {
          if (window.matchMedia("(max-width: 767px)").matches) setMobileOpen(true);
          else setOpen((o) => !o);
        }}
        aria-label={open ? "Hide study workspace" : "Show study workspace"}
        className="fixed z-40 bottom-20 right-4 md:top-24 md:bottom-auto md:right-4 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-sm font-medium text-foreground shadow-lg hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all motion-reduce:transition-none"
      >
        <Sparkles className="size-4 text-primary" />
        <span className="hidden sm:inline">Study Workspace</span>
        <span className="sm:hidden">Study</span>
        {open ? <PanelRightClose className="size-4 hidden md:inline" /> : <PanelRightOpen className="size-4 hidden md:inline" />}
      </button>

      {/* Desktop side panel */}
      <aside
        className={
          "hidden md:flex fixed top-16 bottom-4 right-4 z-30 w-[360px] flex-col rounded-2xl border border-border bg-card shadow-xl overflow-hidden transition-transform duration-200 motion-reduce:transition-none " +
          (open ? "translate-x-0" : "translate-x-[calc(100%+2rem)]")
        }
        aria-hidden={!open}
        aria-label="Study workspace"
      >
        <WorkspaceHeader onClose={() => setOpen(false)} />
        <WorkspaceBody />
      </aside>

      {/* Mobile bottom sheet */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex items-end bg-background/70 backdrop-blur animate-fade-in motion-reduce:animate-none" onClick={() => setMobileOpen(false)}>
          <div
            className="w-full max-h-[85vh] rounded-t-2xl border-t border-border bg-card shadow-xl flex flex-col animate-scale-in motion-reduce:animate-none"
            role="dialog" aria-modal="true" aria-label="Study workspace"
            onClick={(e) => e.stopPropagation()}
          >
            <WorkspaceHeader onClose={() => setMobileOpen(false)} />
            <WorkspaceBody />
          </div>
        </div>
      )}
    </>
  );
}

function WorkspaceHeader({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex items-center justify-between border-b border-border bg-gradient-to-r from-sky-500/10 to-primary/5 px-4 py-3">
      <div className="flex items-center gap-2 min-w-0">
        <Sparkles className="size-4 text-primary shrink-0" />
        <div className="min-w-0">
          <div className="text-sm font-semibold text-foreground truncate">Study Workspace</div>
          <div className="text-[11px] text-muted-foreground truncate">Everything for this lesson, in one place.</div>
        </div>
      </div>
      <button onClick={onClose} aria-label="Close workspace" className="text-muted-foreground hover:text-foreground">
        <X className="size-4" />
      </button>
    </div>
  );
}

// ————————————————————————————————————————————————
// Workspace body — modules
// ————————————————————————————————————————————————
function WorkspaceBody() {
  const [diagrams, setDiagrams] = useState<Diagram[]>(() => readJson<Diagram[]>(DIAGRAM_KEY, []));
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() => readJson<Bookmark[]>(BOOKMARK_KEY, []));
  const [notes, setNotes] = useState<NoteBlob>(() => readJson<NoteBlob>(NOTES_KEY, { updatedAt: 0, text: "" }));
  const [progress, setProgress] = useState<Progress>(() => readJson<Progress>(PROGRESS_KEY, { messages: 0, diagrams: 0, actions: 0, lastAt: 0 }));

  // Track raman:action events → bumps progress + activity indicators
  useEffect(() => {
    const bump = () => {
      setProgress((p) => {
        const next = { ...p, actions: p.actions + 1, lastAt: Date.now() };
        writeJson(PROGRESS_KEY, next);
        return next;
      });
    };
    const refreshDiagrams = () => setDiagrams(readJson<Diagram[]>(DIAGRAM_KEY, []));
    window.addEventListener("raman:action", bump);
    window.addEventListener("storage", refreshDiagrams);
    const t = window.setInterval(refreshDiagrams, 4000);
    return () => {
      window.removeEventListener("raman:action", bump);
      window.removeEventListener("storage", refreshDiagrams);
      window.clearInterval(t);
    };
  }, []);

  const persistBookmarks = useCallback((list: Bookmark[]) => { setBookmarks(list); writeJson(BOOKMARK_KEY, list); }, []);
  const persistNotes = useCallback((blob: NoteBlob) => { setNotes(blob); writeJson(NOTES_KEY, blob); }, []);

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-2" data-workspace>
      <MissionEngine />

      <Module icon={BookOpen} title="Lesson" badge={progress.actions ? `${progress.actions} steps` : undefined} defaultOpen>
        <Row label="Actions taken" value={String(progress.actions)} />
        <Row label="Diagrams created" value={String(diagrams.length)} />
        <Row label="Last activity" value={progress.lastAt ? new Date(progress.lastAt).toLocaleTimeString() : "—"} />
        <Actions items={[
          { label: "Continue this lesson", prompt: "Continue this lesson from where we left off." },
          { label: "Summarize so far", prompt: "Summarize what we've learned so far." },
          { label: "What's next?", prompt: "What should I learn next in this topic?" },
        ]} />
      </Module>

      <Module icon={ImageIcon} title="Diagrams" badge={diagrams.length || undefined}>
        {diagrams.length === 0 ? (
          <Empty>No diagrams yet. Ask Raman to draw one.</Empty>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {diagrams.slice(0, 9).map((d) => (
              <button
                key={d.id}
                onClick={() => dispatchAction(`Continue learning from this diagram: ${d.title}`)}
                className="aspect-video rounded-lg border border-border bg-background overflow-hidden hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:max-w-full [&_svg]:max-h-full flex items-center justify-center p-1"
                title={d.title}
                dangerouslySetInnerHTML={{ __html: d.svg }}
              />
            ))}
          </div>
        )}
        <Actions items={[
          { label: "Draw a new diagram", prompt: "Draw a helpful diagram for what we're studying now." },
          { label: "Label practice", prompt: "Turn the latest diagram into a labelling exercise." },
        ]} />
      </Module>

      <Module icon={Film} title="Visual Learning">
        <Actions items={[
          { label: "Animate the process", prompt: "Show an animated diagram of this process." },
          { label: "Flowchart", prompt: "Draw a flowchart for this concept." },
          { label: "Timeline", prompt: "Draw a timeline of the key events." },
          { label: "Mermaid diagram", prompt: "Generate a mermaid diagram for this concept." },
        ]} />
      </Module>

      <Module icon={StickyNote} title="Smart Notes" badge={notes.text ? "saved" : undefined}>
        <textarea
          value={notes.text}
          onChange={(e) => persistNotes({ updatedAt: Date.now(), text: e.target.value })}
          placeholder="Your notes for this session…"
          className="w-full min-h-[100px] rounded-lg border border-border bg-background p-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <Actions items={[
          { label: "Generate notes", prompt: "Generate structured notes from this lesson." },
          { label: "Summarize", prompt: "Summarize this lesson into concise notes." },
          { label: "Export as markdown", prompt: "Export this lesson's notes as markdown." },
        ]} />
      </Module>

      <Module icon={Layers} title="Flashcards">
        <Actions items={[
          { label: "Create flashcards", prompt: "Create flashcards from this lesson." },
          { label: "Due today", prompt: "Show my flashcards due for review today." },
          { label: "Quiz me with cards", prompt: "Quiz me using the flashcards from this lesson." },
        ]} />
      </Module>

      <Module icon={HelpCircle} title="Practice">
        <Actions items={[
          { label: "MCQs", prompt: "Give me MCQs on this topic." },
          { label: "Numerical", prompt: "Give me numerical problems on this topic." },
          { label: "True / False", prompt: "Give me true/false questions on this topic." },
          { label: "Ordering", prompt: "Give me an ordering question on this topic." },
          { label: "Matching", prompt: "Give me a matching question on this topic." },
          { label: "Topic challenge", prompt: "Give me a challenging problem on this topic." },
        ]} />
      </Module>

      <Module icon={Network} title="Mind Map">
        <Actions items={[
          { label: "Generate mind map", prompt: "Generate a mind map for this topic." },
          { label: "Expand a branch", prompt: "Expand the most important branch of the mind map." },
        ]} />
      </Module>

      <Module icon={Package} title="Revision Pack">
        <Actions items={[
          { label: "Quick revision", prompt: "Give me a quick revision of this lesson." },
          { label: "Formula sheet", prompt: "Give me a formula sheet for this topic." },
          { label: "Memory tricks", prompt: "Give me memory tricks for this topic." },
          { label: "One-page summary", prompt: "Give me a one-page summary of this topic." },
        ]} />
      </Module>

      <Module icon={BarChart3} title="Progress">
        <Row label="Actions" value={String(progress.actions)} />
        <Row label="Diagrams" value={String(diagrams.length)} />
        <Row label="Notes chars" value={String(notes.text.length)} />
        <Row label="Bookmarks" value={String(bookmarks.length)} />
      </Module>

      <Module icon={Bookmark} title="Bookmarks" badge={bookmarks.length || undefined}>
        {bookmarks.length === 0 ? (
          <Empty>Bookmark important lines by clicking Save on messages you want to revisit.</Empty>
        ) : (
          <ul className="space-y-1">
            {bookmarks.map((b) => (
              <li key={b.id} className="flex items-start gap-2 rounded-lg border border-border bg-background p-2 text-xs">
                <span className="flex-1 text-foreground line-clamp-2">{b.text}</span>
                <button
                  onClick={() => persistBookmarks(bookmarks.filter((x) => x.id !== b.id))}
                  className="text-muted-foreground hover:text-foreground" aria-label="Remove bookmark"
                >
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <Actions items={[
          { label: "Bookmark key formulas", prompt: "List the key formulas from this lesson so I can bookmark them." },
        ]} />
      </Module>

      <Module icon={CalendarClock} title="Revision Schedule">
        <Actions items={[
          { label: "Today's revision", prompt: "What should I revise today?" },
          { label: "Upcoming reviews", prompt: "Show me my upcoming spaced-repetition reviews." },
          { label: "Plan spaced repetition", prompt: "Plan a spaced-repetition schedule for this topic." },
        ]} />
      </Module>
    </div>
  );
}

// ————————————————————————————————————————————————
// Small primitives
// ————————————————————————————————————————————————
function Module({
  icon: Icon, title, badge, defaultOpen, children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  badge?: string | number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  return (
    <section className="rounded-xl border border-border bg-background overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2 px-3 py-2 text-left hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon className="size-4 text-primary shrink-0" />
        <span className="text-sm font-semibold text-foreground truncate">{title}</span>
        {badge != null && (
          <span className="rounded-full bg-primary/10 text-primary text-[10px] font-medium px-1.5 py-0.5">{badge}</span>
        )}
        {open ? <ChevronDown className="size-4 text-muted-foreground" /> : <ChevronRight className="size-4 text-muted-foreground" />}
      </button>
      {open && <div className="px-3 pb-3 space-y-2">{children}</div>}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-foreground font-medium tabular-nums">{value}</span>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="text-xs text-muted-foreground italic py-1">{children}</div>;
}

function Actions({ items }: { items: Array<{ label: string; prompt: string }> }) {
  return (
    <div className="flex flex-wrap gap-1.5 pt-1">
      {items.map((a) => (
        <button
          key={a.label}
          type="button"
          onClick={() => dispatchAction(a.prompt)}
          className="rounded-full border border-border bg-background px-2.5 py-1 text-[11px] text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors motion-reduce:transition-none"
        >
          {a.label}
        </button>
      ))}
    </div>
  );
}
