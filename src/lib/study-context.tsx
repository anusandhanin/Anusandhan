// Slice 6 — Shared Learning Context.
//
// Single source of truth for the active study session across Exam Hub,
// Classroom, Notes, Flashcards, Quiz, Practice, Revision and Raman.
// Presentation-layer: state lives in React + localStorage; individual
// modules read `useStudyContext()` and stay in sync automatically.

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

export interface StudyContextState {
  examId: string | null;
  examName: string | null;
  subject: string | null;
  chapter: string | null;
  topic: string | null;
  /** ISO timestamp of last activity — updated on every set(). */
  lastActivity: string | null;
  /** 0–100 rough chapter mastery derived from module signals. */
  chapterMastery: number;
  /** 0–100 exam-wide readiness. */
  examReadiness: number;
}

const EMPTY: StudyContextState = {
  examId: null,
  examName: null,
  subject: null,
  chapter: null,
  topic: null,
  lastActivity: null,
  chapterMastery: 0,
  examReadiness: 0,
};

const STORAGE_KEY = "anusandhan:study-context:v1";

interface StudyContextValue extends StudyContextState {
  set: (patch: Partial<StudyContextState>) => void;
  clear: () => void;
  /** Convenience: focus a chapter under a given exam+subject. */
  focus: (opts: { examId: string; examName?: string; subject?: string; chapter?: string; topic?: string }) => void;
}

const Ctx = createContext<StudyContextValue | null>(null);

export function useStudyContext(): StudyContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStudyContext must be used inside <StudyContextProvider>");
  return v;
}

/** Non-throwing variant for modules that may render outside the provider tree. */
export function useOptionalStudyContext(): StudyContextValue | null {
  return useContext(Ctx);
}

export function StudyContextProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StudyContextState>(EMPTY);
  const hydrated = useRef(false);

  // Hydrate from localStorage after mount (SSR-safe).
  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    try {
      const raw = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StudyContextState>;
        setState((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      /* ignore */
    }
  }, []);

  // Persist on every change.
  useEffect(() => {
    if (!hydrated.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* ignore quota / private-mode */
    }
  }, [state]);

  const set = useCallback((patch: Partial<StudyContextState>) => {
    setState((prev) => ({ ...prev, ...patch, lastActivity: new Date().toISOString() }));
  }, []);

  const clear = useCallback(() => setState(EMPTY), []);

  const focus = useCallback<StudyContextValue["focus"]>((opts) => {
    setState((prev) => ({
      ...prev,
      examId: opts.examId,
      examName: opts.examName ?? prev.examName,
      subject: opts.subject ?? prev.subject,
      chapter: opts.chapter ?? prev.chapter,
      topic: opts.topic ?? prev.topic,
      lastActivity: new Date().toISOString(),
    }));
  }, []);

  const value = useMemo<StudyContextValue>(
    () => ({ ...state, set, clear, focus }),
    [state, set, clear, focus],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
