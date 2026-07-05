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
import { LearningTimeline } from "@/components/ai/shared/learning-timeline";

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

import { dispatchRamanAction, useRamanBus } from "@/lib/raman-bus";

function dispatchAction(prompt: string, label?: string) {
  dispatchRamanAction(prompt, { label, source: "study-workspace" });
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
      <LearningTimeline title="Today's learning journey" emptyHint="Your journey with Raman starts as soon as you begin a lesson." />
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
  const { busy, lastPrompt } = useRamanBus();
  return (
    <div className="flex flex-wrap gap-1.5 pt-1">
      {items.map((a) => {
        const active = busy && lastPrompt === a.prompt;
        const disabled = busy && !active;
        return (
          <button
            key={a.label}
            type="button"
            onClick={() => { if (!disabled) dispatchAction(a.prompt, a.label); }}
            disabled={disabled}
            aria-pressed={active}
            className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[.97] touch-manipulation disabled:opacity-50 disabled:cursor-not-allowed ${active ? "border-primary bg-primary/10 text-primary animate-pulse" : "border-border bg-background text-foreground hover:bg-muted"}`}
          >
            {a.label}
          </button>
        );
      })}
    </div>
  );
}


// ————————————————————————————————————————————————
// Phase 29 — Mission Engine
// ————————————————————————————————————————————————
const MISSION_TEMPLATES: Record<string, { label: string; minutes: number; tasks: Omit<Task, "id" | "status">[] }> = {
  quick: {
    label: "Quick Mission", minutes: 12,
    tasks: [
      { label: "Warm-up recap", prompt: "Give me a 2-minute warm-up recap of what I studied last.", minutes: 2, purpose: "Remember" },
      { label: "Review due flashcards", prompt: "Quiz me on my flashcards due today.", minutes: 5, purpose: "Revise" },
      { label: "3 quick MCQs", prompt: "Give me 3 quick MCQs on my current topic.", minutes: 5, purpose: "Practice" },
    ],
  },
  daily: {
    label: "Daily Mission", minutes: 35,
    tasks: [
      { label: "Learn today's concept", prompt: "Teach me today's concept step by step.", minutes: 8, purpose: "Learn" },
      { label: "Generate concise notes", prompt: "Generate concise notes for what we just learned.", minutes: 5, purpose: "Remember" },
      { label: "Solve 10 questions", prompt: "Give me 10 practice questions on this topic.", minutes: 12, purpose: "Practice" },
      { label: "Review yesterday's cards", prompt: "Review my flashcards from yesterday.", minutes: 5, purpose: "Revise" },
      { label: "Revise weak subtopic", prompt: "Revise my weakest subtopic from this lesson.", minutes: 5, purpose: "Revise" },
    ],
  },
  deep: {
    label: "Deep Study", minutes: 75,
    tasks: [
      { label: "Deep lesson", prompt: "Teach this topic in depth with examples and diagrams.", minutes: 20, purpose: "Learn" },
      { label: "Diagram walkthrough", prompt: "Draw and walk me through the key diagram for this topic.", minutes: 10, purpose: "Learn" },
      { label: "Derivations", prompt: "Take me through the key derivations for this topic.", minutes: 15, purpose: "Challenge" },
      { label: "Mixed practice set", prompt: "Give me a mixed practice set (MCQ + numerical) on this topic.", minutes: 20, purpose: "Practice" },
      { label: "One-page summary", prompt: "Create a one-page summary of everything covered.", minutes: 10, purpose: "Remember" },
    ],
  },
  exam: {
    label: "Exam Revision", minutes: 45,
    tasks: [
      { label: "Formula sheet", prompt: "Give me the formula sheet for my current exam topic.", minutes: 5, purpose: "Remember" },
      { label: "PYQs", prompt: "Give me previous-year questions on this topic.", minutes: 20, purpose: "Practice" },
      { label: "Mistake review", prompt: "Review my recent mistakes and re-teach the concept.", minutes: 10, purpose: "Revise" },
      { label: "Mock recovery quiz", prompt: "Give me a short mock recovery quiz.", minutes: 10, purpose: "Challenge" },
    ],
  },
  weak: {
    label: "Weak Topic Recovery", minutes: 30,
    tasks: [
      { label: "Diagnose weakness", prompt: "Diagnose my weakest concept in this lesson and explain it.", minutes: 10, purpose: "Learn" },
      { label: "Simpler examples", prompt: "Give me simpler examples of this concept.", minutes: 10, purpose: "Practice" },
      { label: "Confirm mastery", prompt: "Test me on this concept to confirm mastery.", minutes: 10, purpose: "Challenge" },
    ],
  },
};

function loadMission(): Mission | null { return readJson<Mission | null>(MISSION_KEY, null); }
function saveMission(m: Mission | null) { if (m) writeJson(MISSION_KEY, m); else try { localStorage.removeItem(MISSION_KEY); } catch { /* */ } }

function buildMission(type: keyof typeof MISSION_TEMPLATES): Mission {
  const tpl = MISSION_TEMPLATES[type];
  return {
    id: `m_${Date.now()}`, type, startedAt: Date.now(), totalMinutes: tpl.minutes,
    tasks: tpl.tasks.map((t, i) => ({ ...t, id: `t${i}`, status: i === 0 ? "active" : "pending" })),
  };
}

function MissionEngine() {
  const [mission, setMission] = useState<Mission | null>(() => loadMission());
  const [history, setHistory] = useState<MissionRecord[]>(() => readJson<MissionRecord[]>(MISSION_HISTORY_KEY, []));
  const [coach, setCoach] = useState<string>("");

  useEffect(() => { saveMission(mission); }, [mission]);

  // Coach nudges based on time spent
  useEffect(() => {
    if (!mission) return;
    const t = window.setInterval(() => {
      const mins = Math.round((Date.now() - mission.startedAt) / 60000);
      if (mins === 25) setCoach("Great progress. Halfway through — keep going.");
      else if (mins === 50) setCoach("You've been studying for 50 minutes. A 2-minute break might help.");
      else if (mins === 90) setCoach("Long session! Consider resuming later with a fresh mind.");
    }, 30_000);
    return () => window.clearInterval(t);
  }, [mission]);

  const activeIdx = mission?.tasks.findIndex((t) => t.status === "active") ?? -1;
  const done = mission?.tasks.filter((t) => t.status === "completed").length ?? 0;
  const total = mission?.tasks.length ?? 0;

  const start = (type: keyof typeof MISSION_TEMPLATES) => {
    const m = buildMission(type);
    setMission(m);
    setCoach(`${MISSION_TEMPLATES[type].label} started. Let's begin.`);
  };

  const advance = (nextStatus: TaskStatus) => {
    if (!mission || activeIdx < 0) return;
    const tasks = mission.tasks.map((t, i) => i === activeIdx ? { ...t, status: nextStatus } : t);
    const nextIdx = tasks.findIndex((t) => t.status === "pending");
    if (nextIdx >= 0) tasks[nextIdx] = { ...tasks[nextIdx], status: "active" };
    setMission({ ...mission, tasks });
    if (nextIdx < 0) finish({ ...mission, tasks });
  };

  const finish = (m: Mission) => {
    const rec: MissionRecord = {
      id: m.id, type: m.type, date: Date.now(),
      completed: m.tasks.filter((t) => t.status === "completed").length,
      total: m.tasks.length,
      minutes: Math.max(1, Math.round((Date.now() - m.startedAt) / 60000)),
    };
    const next = [rec, ...history].slice(0, 30);
    setHistory(next); writeJson(MISSION_HISTORY_KEY, next);
    setMission(null);
    setCoach("Mission complete. Tomorrow: keep the streak going with another daily mission.");
    dispatchAction("Give me a mission summary: what I learned, what I should revise tomorrow, and one recommended next action.");
  };

  const continueMission = () => {
    if (!mission || activeIdx < 0) return;
    dispatchAction(mission.tasks[activeIdx].prompt);
  };

  const streak = useMemo(() => {
    if (history.length === 0) return 0;
    let s = 0; const day = 86400000; let cursor = new Date().setHours(0, 0, 0, 0);
    for (const r of history) {
      const d = new Date(r.date).setHours(0, 0, 0, 0);
      if (d === cursor) { s++; cursor -= day; }
      else if (d === cursor - day && s === 0) { s++; cursor = d - day; }
      else if (d < cursor) break;
    }
    return s;
  }, [history]);

  if (!mission) {
    return (
      <section className="rounded-xl border border-primary/30 bg-gradient-to-br from-primary/10 via-sky-500/5 to-background p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="size-4 text-primary shrink-0" />
            <span className="text-sm font-semibold text-foreground truncate">Today's Mission</span>
          </div>
          {streak > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 text-[10px] font-medium px-1.5 py-0.5">
              <Flame className="size-3" /> {streak}-day streak
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground">Raman will guide you step-by-step. Pick a mission to begin.</p>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(MISSION_TEMPLATES) as Array<keyof typeof MISSION_TEMPLATES>).map((k) => (
            <button
              key={k} onClick={() => start(k)}
              className="rounded-full border border-primary/40 bg-background px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors motion-reduce:transition-none"
            >
              {MISSION_TEMPLATES[k].label} · {MISSION_TEMPLATES[k].minutes}m
            </button>
          ))}
        </div>
        {history.length > 0 && (
          <details className="pt-1">
            <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"><Trophy className="size-3" /> Mission history ({history.length})</summary>
            <ul className="mt-1.5 space-y-1 max-h-40 overflow-y-auto">
              {history.map((r) => (
                <li key={r.id} className="flex items-center justify-between rounded-md border border-border bg-background px-2 py-1 text-[11px]">
                  <span className="text-foreground truncate">{MISSION_TEMPLATES[r.type as keyof typeof MISSION_TEMPLATES]?.label ?? r.type}</span>
                  <span className="text-muted-foreground tabular-nums">{r.completed}/{r.total} · {r.minutes}m</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    );
  }

  const active = mission.tasks[activeIdx];
  const tpl = MISSION_TEMPLATES[mission.type as keyof typeof MISSION_TEMPLATES];

  return (
    <section className="rounded-xl border border-primary/30 bg-gradient-to-br from-primary/10 via-sky-500/5 to-background p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="size-4 text-primary shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-foreground truncate">{tpl?.label ?? "Mission"}</div>
            <div className="text-[11px] text-muted-foreground">{done}/{total} complete · {tpl?.minutes}m planned</div>
          </div>
        </div>
        <button onClick={() => setMission(null)} aria-label="End mission" className="text-muted-foreground hover:text-foreground text-[11px]">End</button>
      </div>

      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={total}>
        <div className="h-full bg-primary transition-all motion-reduce:transition-none" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
      </div>

      {coach && (
        <div className="flex items-start gap-1.5 rounded-lg bg-primary/5 border border-primary/20 px-2 py-1.5 text-[11px] text-foreground">
          <Coffee className="size-3.5 text-primary shrink-0 mt-px" />
          <span className="flex-1">{coach}</span>
        </div>
      )}

      <ul className="space-y-1" aria-label="Mission tasks">
        {mission.tasks.map((t, i) => (
          <li
            key={t.id}
            className={
              "flex items-center gap-2 rounded-lg border px-2 py-1.5 text-[12px] " +
              (i === activeIdx
                ? "border-primary/40 bg-background"
                : t.status === "completed"
                  ? "border-border bg-muted/40 text-muted-foreground line-through"
                  : t.status === "skipped"
                    ? "border-border bg-muted/20 text-muted-foreground italic"
                    : "border-border bg-background/60 text-muted-foreground")
            }
          >
            {t.status === "completed" ? <CheckCircle2 className="size-3.5 text-primary shrink-0" />
              : t.status === "skipped" ? <SkipForward className="size-3.5 shrink-0" />
              : <span className="size-3.5 rounded-full border border-current shrink-0" />}
            <span className="flex-1 truncate">{t.label}</span>
            <span className="text-[10px] tabular-nums shrink-0">{t.minutes}m</span>
          </li>
        ))}
      </ul>

      {active && (
        <div className="space-y-1.5 pt-1">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground font-semibold">Next up · {active.purpose}</div>
          <button
            onClick={continueMission}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-primary text-primary-foreground px-3 py-2 text-sm font-semibold shadow-sm hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-opacity motion-reduce:transition-none"
          >
            <Play className="size-4" /> Continue Mission — {active.label}
          </button>
          <div className="flex items-center justify-between gap-2">
            <button onClick={() => advance("skipped")} className="text-[11px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1"><SkipForward className="size-3" /> Skip</button>
            <button onClick={() => advance("completed")} className="text-[11px] text-primary hover:opacity-80 inline-flex items-center gap-1"><CheckCircle2 className="size-3" /> Mark done</button>
          </div>
        </div>
      )}
    </section>
  );
}
