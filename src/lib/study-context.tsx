// Slice 6 + 7 — Unified Study Session Engine.
//
// Single source of truth for the active learning session across Exam Hub,
// Classroom, Notes, Flashcards, Quiz, Practice, Revision and Raman.
// Every module hydrates from `useStudyContext()`, writes back via `set()`
// / `recordProgress()`, and reads AI recommendations from `useStudyRecommendations()`.
//
// State lives in React and is persisted (debounced, batched) to
// localStorage so navigation, refresh and cross-tool switches all resume
// the exact prior session.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type StudyTool =
  | "notes"
  | "flashcards"
  | "quiz"
  | "practice"
  | "mindmap"
  | "revision"
  | "raman";

/** Per-module resume slice — every field optional; modules read what they need. */
export interface ModuleResumeState {
  /** Currently open note id. */
  noteId?: string | null;
  /** Scroll position (px) of the primary content pane. */
  scrollY?: number;
  /** Currently selected tab inside the module. */
  tab?: string;
  /** Flashcard deck + card index. */
  deckId?: string | null;
  cardIndex?: number;
  /** Quiz session + question index. */
  quizId?: string | null;
  questionIndex?: number;
  /** Practice set + progress ratio 0..1. */
  practiceSetId?: string | null;
  practiceProgress?: number;
  /** Raman conversation id. */
  conversationId?: string | null;
  /** Timer state (seconds elapsed). */
  timerSeconds?: number;
}

/** Progress signals collected from each module — normalized 0..100. */
export interface ProgressSignals {
  /** % of active note read. */
  noteProgress: number;
  /** Avg flashcard mastery in the active chapter. */
  flashcardMastery: number;
  /** Avg quiz accuracy in the active chapter. */
  quizAccuracy: number;
  /** % of practice set completed. */
  practiceCompletion: number;
  /** Days since last revision (clamped to 30). */
  revisionDaysAgo: number;
  /** Raman tutoring sessions logged for this chapter. */
  ramanSessions: number;
  /** Latest mock performance % for the parent subject. */
  mockPerformance: number;
}

export interface StudyContextState {
  examId: string | null;
  examName: string | null;
  subject: string | null;
  chapter: string | null;
  topic: string | null;
  /** Currently open syllabus node id (for the syllabus tree). */
  syllabusNodeId: string | null;
  /** Chapter-scoped bookmarks (note / card / question ids). */
  bookmarks: string[];
  /** Which tool the user is currently inside. */
  activeTool: StudyTool | null;
  /** ISO timestamp of last activity. */
  lastActivity: string | null;
  /** Per-module resume state, keyed by tool. */
  resume: Partial<Record<StudyTool, ModuleResumeState>>;
  /** Latest progress signals for the active chapter. */
  progress: ProgressSignals;
}

const EMPTY_PROGRESS: ProgressSignals = {
  noteProgress: 0,
  flashcardMastery: 0,
  quizAccuracy: 0,
  practiceCompletion: 0,
  revisionDaysAgo: 30,
  ramanSessions: 0,
  mockPerformance: 0,
};

const EMPTY: StudyContextState = {
  examId: null,
  examName: null,
  subject: null,
  chapter: null,
  topic: null,
  syllabusNodeId: null,
  bookmarks: [],
  activeTool: null,
  lastActivity: null,
  resume: {},
  progress: EMPTY_PROGRESS,
};

const STORAGE_KEY = "anusandhan:study-context:v2";
const PERSIST_DEBOUNCE_MS = 250;

export interface StudyRecommendation {
  id: string;
  title: string;
  body: string;
  tone: "info" | "success" | "warning";
  cta?: { label: string; tool: StudyTool };
}

interface StudyContextValue extends StudyContextState {
  /** Derived: 0..100 chapter mastery from progress signals. */
  chapterMastery: number;
  /** Derived: 0..100 subject progress. */
  subjectProgress: number;
  /** Derived: 0..100 exam readiness. */
  examReadiness: number;

  set: (patch: Partial<StudyContextState>) => void;
  clear: () => void;
  focus: (opts: {
    examId: string;
    examName?: string;
    subject?: string;
    chapter?: string;
    topic?: string;
  }) => void;
  /** Mark the currently active tool (called by the sticky header on switch). */
  setActiveTool: (tool: StudyTool) => void;
  /** Persist per-module resume state; shallow-merged into `resume[tool]`. */
  updateResume: (tool: StudyTool, patch: ModuleResumeState) => void;
  /** Push module progress signals (partial); values are clamped 0..100. */
  recordProgress: (patch: Partial<ProgressSignals>) => void;
  /** Toggle bookmark by id. */
  toggleBookmark: (id: string) => void;
}

const Ctx = createContext<StudyContextValue | null>(null);

export function useStudyContext(): StudyContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStudyContext must be used inside <StudyContextProvider>");
  return v;
}

export function useOptionalStudyContext(): StudyContextValue | null {
  return useContext(Ctx);
}

function clamp(n: number, lo = 0, hi = 100): number {
  return Math.max(lo, Math.min(hi, n));
}

function deriveMastery(p: ProgressSignals): number {
  // Weighted blend — mirror what a mastery model would compute.
  const w =
    p.noteProgress * 0.15 +
    p.flashcardMastery * 0.2 +
    p.quizAccuracy * 0.25 +
    p.practiceCompletion * 0.2 +
    Math.max(0, 100 - p.revisionDaysAgo * 3) * 0.1 +
    Math.min(100, p.ramanSessions * 20) * 0.1;
  return Math.round(clamp(w));
}

export function StudyContextProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StudyContextState>(EMPTY);
  const hydrated = useRef(false);
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate once after mount (SSR-safe).
  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    try {
      const raw = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StudyContextState>;
        setState((prev) => ({
          ...prev,
          ...parsed,
          bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : prev.bookmarks,
          resume: parsed.resume && typeof parsed.resume === "object" ? parsed.resume : prev.resume,
          progress: { ...prev.progress, ...(parsed.progress ?? {}) },
        }));
      }
    } catch {
      /* ignore */
    }
  }, []);

  // Debounced persistence — batches rapid updates.
  useEffect(() => {
    if (!hydrated.current) return;
    if (persistTimer.current) clearTimeout(persistTimer.current);
    persistTimer.current = setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        /* quota / private mode — ignore */
      }
    }, PERSIST_DEBOUNCE_MS);
    return () => {
      if (persistTimer.current) clearTimeout(persistTimer.current);
    };
  }, [state]);

  const stamp = () => new Date().toISOString();

  const set = useCallback((patch: Partial<StudyContextState>) => {
    setState((prev) => ({ ...prev, ...patch, lastActivity: stamp() }));
  }, []);

  const clear = useCallback(() => setState(EMPTY), []);

  const focus = useCallback<StudyContextValue["focus"]>((opts) => {
    setState((prev) => {
      const chapterChanged = opts.chapter && opts.chapter !== prev.chapter;
      return {
        ...prev,
        examId: opts.examId,
        examName: opts.examName ?? prev.examName,
        subject: opts.subject ?? prev.subject,
        chapter: opts.chapter ?? prev.chapter,
        topic: opts.topic ?? prev.topic,
        // Reset chapter-scoped progress when the chapter itself changes.
        progress: chapterChanged ? EMPTY_PROGRESS : prev.progress,
        bookmarks: chapterChanged ? [] : prev.bookmarks,
        lastActivity: stamp(),
      };
    });
  }, []);

  const setActiveTool = useCallback((tool: StudyTool) => {
    setState((prev) => (prev.activeTool === tool ? prev : { ...prev, activeTool: tool, lastActivity: stamp() }));
  }, []);

  const updateResume = useCallback((tool: StudyTool, patch: ModuleResumeState) => {
    setState((prev) => ({
      ...prev,
      resume: { ...prev.resume, [tool]: { ...(prev.resume[tool] ?? {}), ...patch } },
      lastActivity: stamp(),
    }));
  }, []);

  const recordProgress = useCallback((patch: Partial<ProgressSignals>) => {
    setState((prev) => {
      const next: ProgressSignals = { ...prev.progress };
      (Object.keys(patch) as (keyof ProgressSignals)[]).forEach((k) => {
        const v = patch[k];
        if (typeof v === "number") next[k] = k === "ramanSessions" ? Math.max(0, v) : clamp(v);
      });
      return { ...prev, progress: next, lastActivity: stamp() };
    });
  }, []);

  const toggleBookmark = useCallback((id: string) => {
    setState((prev) => {
      const has = prev.bookmarks.includes(id);
      return {
        ...prev,
        bookmarks: has ? prev.bookmarks.filter((b) => b !== id) : [...prev.bookmarks, id],
        lastActivity: stamp(),
      };
    });
  }, []);

  const chapterMastery = useMemo(() => deriveMastery(state.progress), [state.progress]);
  const subjectProgress = useMemo(
    () => Math.round((chapterMastery + state.progress.mockPerformance) / 2),
    [chapterMastery, state.progress.mockPerformance],
  );
  const examReadiness = useMemo(
    () => Math.round(clamp(subjectProgress * 0.7 + state.progress.mockPerformance * 0.3)),
    [subjectProgress, state.progress.mockPerformance],
  );

  const value = useMemo<StudyContextValue>(
    () => ({
      ...state,
      chapterMastery,
      subjectProgress,
      examReadiness,
      set,
      clear,
      focus,
      setActiveTool,
      updateResume,
      recordProgress,
      toggleBookmark,
    }),
    [state, chapterMastery, subjectProgress, examReadiness, set, clear, focus, setActiveTool, updateResume, recordProgress, toggleBookmark],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Contextual AI recommendations derived from the shared study context. */
export function useStudyRecommendations(): StudyRecommendation[] {
  const ctx = useOptionalStudyContext();
  return useMemo<StudyRecommendation[]>(() => {
    if (!ctx || !ctx.chapter) return [];
    const recs: StudyRecommendation[] = [];
    const p = ctx.progress;

    if (p.noteProgress >= 90 && p.quizAccuracy < 60) {
      recs.push({
        id: "post-notes-quiz",
        title: "You've finished the chapter notes",
        body: "Try a 10-question quiz to lock it in.",
        tone: "info",
        cta: { label: "Start quiz", tool: "quiz" },
      });
    }
    if (p.quizAccuracy > 0 && p.quizAccuracy < 60) {
      recs.push({
        id: "quiz-low",
        title: "Quiz accuracy is below target",
        body: `You're at ${p.quizAccuracy}%. Review the flashcards for the weak topics first.`,
        tone: "warning",
        cta: { label: "Open flashcards", tool: "flashcards" },
      });
    }
    if (p.revisionDaysAgo >= 7) {
      recs.push({
        id: "revision-overdue",
        title: "Revision is overdue",
        body: `Last revised ${p.revisionDaysAgo} days ago — a quick 5-minute spaced pass will help.`,
        tone: "warning",
        cta: { label: "Revise now", tool: "revision" },
      });
    }
    if (ctx.chapterMastery >= 75 && p.mockPerformance < ctx.chapterMastery - 10) {
      recs.push({
        id: "ready-mock",
        title: "You're ready for a sectional mock",
        body: "Chapter mastery is strong. Test it under exam conditions.",
        tone: "success",
        cta: { label: "Start practice", tool: "practice" },
      });
    }
    if (ctx.chapter && p.ramanSessions === 0) {
      recs.push({
        id: "meet-raman",
        title: "Stuck on a concept?",
        body: "Ask Raman — he already knows your exam, subject and chapter.",
        tone: "info",
        cta: { label: "Ask Raman", tool: "raman" },
      });
    }
    return recs;
  }, [ctx]);
}
