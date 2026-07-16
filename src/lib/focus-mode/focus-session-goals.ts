/**
 * Focus Session Goals — optional pre-session commitment (pages to
 * read, questions to solve, chapter to revise, estimated minutes).
 * Progress is reported by the module; the engine snapshots the
 * final state into completion summaries and Daily Missions.
 */

import type { FocusModule } from "./deep-focus-analytics";

export type GoalUnit = "pages" | "questions" | "minutes" | "cards" | "sections" | "custom";

export interface FocusSessionGoal {
  id: string;
  module: FocusModule;
  unit: GoalUnit;
  target: number;
  label: string;
  estimatedMinutes?: number;
  createdAt: string;
  progress: number;
  completedAt?: string;
}

const LS_KEY = "anusandhan.focus.goal.active.v1";

function safeRead(): FocusSessionGoal | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as FocusSessionGoal) : null;
  } catch { return null; }
}
function safeWrite(g: FocusSessionGoal | null) {
  if (typeof window === "undefined") return;
  try { g ? window.localStorage.setItem(LS_KEY, JSON.stringify(g)) : window.localStorage.removeItem(LS_KEY); }
  catch { /* ignore */ }
  try { window.dispatchEvent(new CustomEvent("anusandhan:focus:goal", { detail: g })); } catch { /* ignore */ }
}

export const focusSessionGoals = {
  set(input: Omit<FocusSessionGoal, "id" | "createdAt" | "progress">): FocusSessionGoal {
    const g: FocusSessionGoal = {
      id: `fg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(), progress: 0, ...input,
    };
    safeWrite(g);
    return g;
  },
  current(): FocusSessionGoal | null { return safeRead(); },
  report(progress: number): FocusSessionGoal | null {
    const g = safeRead(); if (!g) return null;
    g.progress = Math.max(0, progress);
    if (g.progress >= g.target && !g.completedAt) g.completedAt = new Date().toISOString();
    safeWrite(g); return g;
  },
  clear(): void { safeWrite(null); },
  completion(g: FocusSessionGoal | null): number {
    if (!g || g.target <= 0) return 0;
    return Math.min(1, g.progress / g.target);
  },
};
