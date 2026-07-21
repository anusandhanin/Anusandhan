/**
 * LearningObjectContext — preserves navigation context across surfaces
 * so a jump from Mind Map → Formula → Note → Quiz never loses origin.
 *
 * Uses sessionStorage so a browser refresh doesn't blow away breadcrumbs.
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import type { LearningObjectOrigin } from "./types";

const KEY = "anusandhan.lo.origin";

interface Ctx {
  origin: LearningObjectOrigin | null;
  setOrigin: (o: LearningObjectOrigin | null) => void;
}

const LearningObjectContext = createContext<Ctx>({ origin: null, setOrigin: () => {} });

function readInitial(): LearningObjectOrigin | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as LearningObjectOrigin) : null;
  } catch { return null; }
}

export function LearningObjectProvider({ children }: { children: ReactNode }) {
  const [origin, setOriginState] = useState<LearningObjectOrigin | null>(null);

  useEffect(() => { setOriginState(readInitial()); }, []);

  const value = useMemo<Ctx>(() => ({
    origin,
    setOrigin: (o) => {
      setOriginState(o);
      if (typeof window === "undefined") return;
      try {
        if (o) window.sessionStorage.setItem(KEY, JSON.stringify(o));
        else window.sessionStorage.removeItem(KEY);
      } catch { /* noop */ }
    },
  }), [origin]);

  return <LearningObjectContext.Provider value={value}>{children}</LearningObjectContext.Provider>;
}

export function useLearningObjectOrigin() {
  return useContext(LearningObjectContext);
}
