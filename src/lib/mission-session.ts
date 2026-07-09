// Phase 3.1b — Adaptive Mission Execution session store.
//
// Client-side ephemeral state for a running Daily Mission. Persists to
// localStorage so the student can navigate to a studio route (Notes, PYQs,
// Flashcards…) and return to Focus Mode without losing progress. Zero
// server schema — completion is broadcast through the Learning Event Bus,
// which already invalidates SIL / recommendations / revision-plan.

import { useCallback, useEffect, useState } from "react";
import {
  BookOpen, Brain, Coffee, GraduationCap, Layers, MessageSquare,
  NotebookPen, RefreshCw, Rocket, Sparkles, Target, Zap,
} from "lucide-react";
import type { MissionTask, MissionTaskKind } from "@/lib/mission";
import { useEmitLearningEvent } from "@/lib/student-intelligence";
import { kvSetAuto, kvDeleteAuto } from "@/lib/persistence/cloud-kv";

const STORAGE_KEY = "anusandhan.mission-session.v1";

const ICON_BY_KIND: Record<MissionTaskKind, MissionTask["icon"]> = {
  learn: BookOpen,
  revise: RefreshCw,
  practice: Zap,
  quiz: Target,
  mindmap: Brain,
  raman: MessageSquare,
  challenge: Rocket,
  break: Coffee,
  notes: NotebookPen,
  flashcards: Layers,
  pyq: GraduationCap,
};

export type MissionSessionState = {
  startedAt: number;
  tasks: MissionTask[];
  completedIds: string[];
  skippedIds: string[];
  currentIndex: number;
  // Timer runtime state
  taskStartedAt: number | null;
  onBreak: boolean;
  finishedAt: number | null;
};

function initial(tasks: MissionTask[]): MissionSessionState {
  return {
    startedAt: Date.now(),
    tasks,
    completedIds: [],
    skippedIds: [],
    currentIndex: 0,
    taskStartedAt: Date.now(),
    onBreak: false,
    finishedAt: null,
  };
}

function normalizeTask(task: MissionTask): MissionTask {
  const kind = task.kind in ICON_BY_KIND ? task.kind : "learn";
  return {
    ...task,
    kind,
    icon: typeof task.icon === "function" ? task.icon : ICON_BY_KIND[kind],
    cta: task.cta ?? { label: "Continue", to: "/dashboard" },
  };
}

function normalizeState(value: unknown): MissionSessionState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as Partial<MissionSessionState>;
  if (!Array.isArray(state.tasks) || state.tasks.length === 0) return null;
  return {
    startedAt: typeof state.startedAt === "number" ? state.startedAt : Date.now(),
    tasks: state.tasks.map((task) => normalizeTask(task as MissionTask)),
    completedIds: Array.isArray(state.completedIds) ? state.completedIds : [],
    skippedIds: Array.isArray(state.skippedIds) ? state.skippedIds : [],
    currentIndex: typeof state.currentIndex === "number" ? state.currentIndex : 0,
    taskStartedAt: typeof state.taskStartedAt === "number" ? state.taskStartedAt : Date.now(),
    onBreak: !!state.onBreak,
    finishedAt: typeof state.finishedAt === "number" ? state.finishedAt : null,
  };
}

function load(): MissionSessionState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return normalizeState(JSON.parse(raw));
  } catch {
    return null;
  }
}

function save(state: MissionSessionState | null) {
  if (typeof window === "undefined") return;
  try {
    if (!state) {
      window.localStorage.removeItem(STORAGE_KEY);
      kvDeleteAuto("mission-session", "state");
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      kvSetAuto("mission-session", "state", state);
    }
  } catch { /* ignore quota */ }
}

export function useMissionSession() {
  const [state, setState] = useState<MissionSessionState | null>(() => load());
  const emit = useEmitLearningEvent();

  // Cross-tab sync
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      try {
        setState(e.newValue ? normalizeState(JSON.parse(e.newValue)) : null);
      } catch {
        setState(null);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const commit = useCallback((next: MissionSessionState | null) => {
    save(next);
    setState(next);
  }, []);

  const start = useCallback((tasks: MissionTask[]) => {
    commit(initial(tasks.filter((t) => t.kind !== "break")));
  }, [commit]);

  const currentTask = state && state.currentIndex < state.tasks.length
    ? state.tasks[state.currentIndex]
    : null;

  const advance = useCallback(() => {
    if (!state) return;
    const nextIdx = state.currentIndex + 1;
    const done = nextIdx >= state.tasks.length;
    // Auto-schedule a 5-min break every ~25 min of study
    const elapsedSinceBreak = state.taskStartedAt
      ? (Date.now() - state.startedAt) / 60000
      : 0;
    const shouldBreak = !done && !state.onBreak && elapsedSinceBreak >= 25;
    commit({
      ...state,
      currentIndex: nextIdx,
      taskStartedAt: done ? null : Date.now(),
      onBreak: shouldBreak,
      finishedAt: done ? Date.now() : null,
    });
  }, [state, commit]);

  const complete = useCallback((taskId: string) => {
    if (!state) return;
    const next: MissionSessionState = {
      ...state,
      completedIds: state.completedIds.includes(taskId)
        ? state.completedIds
        : [...state.completedIds, taskId],
    };
    save(next); setState(next);
    // Broadcast to the Learning Event Bus so SIL, recommendations, revision
    // and the mission itself recalculate — no page refresh required.
    const t = state.tasks.find((x) => x.id === taskId);
    if (t?.kind === "quiz") emit("quiz.completed");
    else if (t?.kind === "flashcards" || t?.kind === "revise") emit("flashcards.reviewed");
    else if (t?.kind === "pyq") emit("pyq.completed");
    else if (t?.kind === "notes") emit("notes.viewed");
    else if (t?.kind === "mindmap") emit("mindmap.viewed");
    else if (t?.kind === "raman") emit("raman.chat.completed");
    else emit("daily_mission.completed");
    // Move to next task
    setTimeout(() => advance(), 400);
  }, [state, emit, advance]);

  const skip = useCallback((taskId: string) => {
    if (!state) return;
    const t = state.tasks.find((x) => x.id === taskId);
    if (!t) return;
    // Reinsert skipped task at the end (Later Today) unless P1 — P1 stays next.
    const remaining = state.tasks.filter((_, i) => i !== state.currentIndex);
    const requeued = t.priority === 1
      ? [t, ...remaining.slice(state.currentIndex)]
      : [...remaining, t];
    commit({
      ...state,
      tasks: [...state.tasks.slice(0, state.currentIndex), ...requeued],
      skippedIds: state.skippedIds.includes(taskId)
        ? state.skippedIds
        : [...state.skippedIds, taskId],
      taskStartedAt: Date.now(),
    });
  }, [state, commit]);

  const replace = useCallback((taskId: string, replacement: MissionTask) => {
    if (!state) return;
    const idx = state.tasks.findIndex((t) => t.id === taskId);
    if (idx < 0) return;
    const nextTasks = [...state.tasks];
    nextTasks[idx] = { ...replacement, id: `${replacement.id}-repl-${Date.now()}` };
    commit({ ...state, tasks: nextTasks, taskStartedAt: Date.now() });
  }, [state, commit]);

  const endBreak = useCallback(() => {
    if (!state) return;
    commit({ ...state, onBreak: false, taskStartedAt: Date.now() });
  }, [state, commit]);

  const abandon = useCallback(() => commit(null), [commit]);

  const totalMinutes = state?.tasks.reduce((s, t) => s + t.minutes, 0) ?? 0;
  const completedMinutes = state
    ? state.tasks
        .filter((t) => state.completedIds.includes(t.id))
        .reduce((s, t) => s + t.minutes, 0)
    : 0;
  const remainingMinutes = Math.max(0, totalMinutes - completedMinutes);
  const progressPct = totalMinutes > 0 ? Math.round((completedMinutes / totalMinutes) * 100) : 0;

  return {
    state,
    currentTask,
    isRunning: !!state && !state.finishedAt,
    isComplete: !!state?.finishedAt,
    onBreak: !!state?.onBreak,
    progressPct,
    remainingMinutes,
    totalMinutes,
    completedCount: state?.completedIds.length ?? 0,
    skippedCount: state?.skippedIds.length ?? 0,
    taskCount: state?.tasks.length ?? 0,
    start, complete, skip, replace, endBreak, abandon,
  };
}
