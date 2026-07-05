// Client-side learning-continuity ledger. Records every module the student
// finishes in this session so surfaces can render a unified timeline, resume
// intelligently, and recommend the next best module without asking the
// backend or duplicating server state.
//
// This file is a thin, dependency-free primitive. Wire it into any surface
// by calling `logActivity()` at completion time; render it via
// `<LearningTimeline/>` and `<AfterActivity/>`.

import { useSyncExternalStore } from "react";

export type ActivityKind =
  | "lesson"
  | "notes"
  | "flashcards"
  | "quiz"
  | "practice"
  | "mistakes"
  | "revision"
  | "pdf"
  | "mission"
  | "mindmap";

export type ActivityEntry = {
  id: string;
  kind: ActivityKind;
  title: string;
  /** Optional context so the next surface can pick up seamlessly. */
  context?: {
    subject?: string;
    topic?: string;
    chapter?: string;
    exam?: string;
    sourceId?: string;
    to?: string;
  };
  /** Milliseconds spent in the activity, when known. */
  durationMs?: number;
  /** Optional confidence/accuracy 0..1 for reflection surfaces. */
  score?: number;
  at: number;
};

const LS_TIMELINE = "anusandhan.continuity.timeline.v1";
const LS_CONTEXT = "anusandhan.continuity.context.v1";
const MAX_ENTRIES = 40;

// ── Storage plumbing ─────────────────────────────────────────────────────

const listeners = new Set<() => void>();
function emit() {
  for (const l of listeners) l();
}

function readTimeline(): ActivityEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LS_TIMELINE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ActivityEntry[]) : [];
  } catch {
    return [];
  }
}

function writeTimeline(entries: ActivityEntry[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_TIMELINE, JSON.stringify(entries.slice(-MAX_ENTRIES)));
  } catch {
    /* quota / private mode — silent */
  }
}

function readContext(): NonNullable<ActivityEntry["context"]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(LS_CONTEXT);
    return raw ? (JSON.parse(raw) as NonNullable<ActivityEntry["context"]>) : {};
  } catch {
    return {};
  }
}

function writeContext(ctx: NonNullable<ActivityEntry["context"]>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_CONTEXT, JSON.stringify(ctx));
  } catch {
    /* silent */
  }
}

// ── Public API ───────────────────────────────────────────────────────────

/**
 * Record a completed activity. Merges the entry's context into the running
 * session context so the next surface never has to ask what the student is
 * studying.
 */
export function logActivity(entry: Omit<ActivityEntry, "id" | "at"> & { at?: number }) {
  if (typeof window === "undefined") return;
  const full: ActivityEntry = {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : String(Date.now() + Math.random()),
    at: entry.at ?? Date.now(),
    ...entry,
  };
  const next = [...readTimeline(), full];
  writeTimeline(next);
  if (entry.context) writeContext({ ...readContext(), ...entry.context });
  emit();
}

/** Overwrite / extend the running study context without adding a timeline entry. */
export function setContext(patch: NonNullable<ActivityEntry["context"]>) {
  writeContext({ ...readContext(), ...patch });
  emit();
}

/** Clear timeline + context. Used by "Start fresh session" flows. */
export function clearContinuity() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(LS_TIMELINE);
  window.localStorage.removeItem(LS_CONTEXT);
  emit();
}

/** Get today's entries only. */
export function getTodayTimeline(): ActivityEntry[] {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const t = start.getTime();
  return readTimeline().filter((e) => e.at >= t);
}

// ── React hooks ──────────────────────────────────────────────────────────

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === LS_TIMELINE || e.key === LS_CONTEXT) cb();
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

export function useLearningTimeline(): ActivityEntry[] {
  return useSyncExternalStore(subscribe, readTimeline, () => []);
}

export function useLearningContext(): NonNullable<ActivityEntry["context"]> {
  return useSyncExternalStore(subscribe, readContext, () => ({}));
}

// ── Auto-flow: what should come after X? ─────────────────────────────────

export type NextStep = {
  kind: ActivityKind;
  label: string;
  reason: string;
  to?: string;
  icon: string;
};

/**
 * Deterministic "what next?" mapping so Raman recommends the same flow across
 * surfaces. Callers pass the last completed activity plus current context
 * (subject/topic/sourceId) and get one dominant next step + two alternatives.
 */
export function pickNextAfter(
  last: ActivityKind,
  ctx: NonNullable<ActivityEntry["context"]> = {},
): { dominant: NextStep; alternatives: NextStep[] } {
  const q = new URLSearchParams();
  if (ctx.topic) q.set("topic", ctx.topic);
  if (ctx.subject) q.set("subject", ctx.subject);
  const suffix = q.toString() ? `?${q.toString()}` : "";

  const STEP: Record<ActivityKind, NextStep> = {
    lesson: { kind: "lesson", label: "Continue lesson", reason: "Pick up where the teacher left off.", to: `/ai/tutor${suffix}`, icon: "📘" },
    notes: { kind: "notes", label: "Generate notes", reason: "Turn this into notes you can revise later.", to: `/ai/notes${suffix}`, icon: "📝" },
    flashcards: { kind: "flashcards", label: "Create flashcards", reason: "Lock it into memory with spaced recall.", to: `/ai/smart-flashcards${suffix}`, icon: "🃏" },
    quiz: { kind: "quiz", label: "Take a quick quiz", reason: "Check your understanding with 5 questions.", to: `/ai/quiz-generator${suffix}`, icon: "🎯" },
    practice: { kind: "practice", label: "Practice questions", reason: "Apply the idea before moving on.", to: `/ai/quiz-generator${suffix}`, icon: "✍️" },
    mistakes: { kind: "mistakes", label: "Review mistakes", reason: "Turn errors into mastery.", to: `/mistake-book${suffix}`, icon: "🔍" },
    revision: { kind: "revision", label: "Revision pack", reason: "A short recall round to seal it in.", to: `/ai/smart-flashcards${suffix}`, icon: "🔁" },
    pdf: { kind: "pdf", label: "Ask Raman about the PDF", reason: "Continue reading with Raman by your side.", to: `/ai/pdf${suffix}`, icon: "📄" },
    mission: { kind: "mission", label: "Continue mission", reason: "Keep today's mission moving.", to: `/planner${suffix}`, icon: "🎯" },
    mindmap: { kind: "mindmap", label: "See the mind map", reason: "Zoom out and see the whole topic.", to: `/ai/mind-maps${suffix}`, icon: "🕸️" },
  };

  // The flow rules from the phase spec, encoded as (last → [dominant, ...alts]).
  const flow: Record<ActivityKind, ActivityKind[]> = {
    lesson: ["notes", "flashcards", "quiz"],
    notes: ["flashcards", "quiz", "revision"],
    flashcards: ["practice", "quiz", "lesson"],
    quiz: ["mistakes", "flashcards", "revision"],
    practice: ["mistakes", "flashcards", "lesson"],
    mistakes: ["flashcards", "revision", "practice"],
    revision: ["lesson", "quiz", "notes"],
    pdf: ["notes", "flashcards", "quiz"],
    mission: ["lesson", "practice", "revision"],
    mindmap: ["notes", "lesson", "flashcards"],
  };

  const [d, ...alts] = flow[last];
  return {
    dominant: STEP[d],
    alternatives: alts.slice(0, 2).map((k) => STEP[k]),
  };
}
