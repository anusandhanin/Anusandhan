/**
 * Universal Study Session Engine (RC1).
 *
 * Additive orchestrator that turns individual module usage (reading,
 * quizzes, Raman, revision, flashcards, mock tests, reflection) into a
 * single "study session" with ordered activities, progress, and
 * duration accounting.
 *
 * The engine owns no UI. Modules `reportActivity()` as they run and
 * consumers (dashboard cards, daily mission, timeline, analytics)
 * read via `getCurrentSession()` / `subscribe()`. Fully in-memory with
 * a lightweight localStorage mirror so a page refresh does not lose
 * the active session.
 */

export type SessionActivityKind =
  | "recall" | "read" | "practice" | "discuss"
  | "revise" | "reflect" | "break" | "custom";

export interface SessionActivity {
  id: string;
  kind: SessionActivityKind;
  label: string;
  module: string;                 // e.g. "notes", "quizzes", "raman"
  started_at: string;
  ended_at?: string;
  duration_ms?: number;
  progress?: number;              // 0..1
  meta?: Record<string, unknown>;
}

export interface StudySession {
  id: string;
  user_id: string;
  started_at: string;
  ended_at?: string;
  planned_duration_ms?: number;
  activities: SessionActivity[];
  active_activity_id?: string;
}

type Listener = (s: StudySession | null) => void;

const LS_KEY = "anusandhan.session-engine.v1";
let current: StudySession | null = null;
const listeners = new Set<Listener>();

function uid(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    if (current) window.localStorage.setItem(LS_KEY, JSON.stringify(current));
    else window.localStorage.removeItem(LS_KEY);
  } catch { /* ignore quota */ }
}

function emit() { for (const fn of listeners) { try { fn(current); } catch { /* ignore */ } } }

/** Restore any in-progress session (call once on app boot). */
export function hydrateSessionEngine(): void {
  if (current || typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    if (raw) current = JSON.parse(raw) as StudySession;
  } catch { current = null; }
}

export function startSession(input: { user_id: string; planned_duration_ms?: number }): StudySession {
  if (current && !current.ended_at) return current;
  current = {
    id: uid("ses"),
    user_id: input.user_id,
    started_at: new Date().toISOString(),
    planned_duration_ms: input.planned_duration_ms,
    activities: [],
  };
  persist(); emit();
  return current;
}

export function endSession(): StudySession | null {
  if (!current) return null;
  // finalize any open activity
  if (current.active_activity_id) endActivity(current.active_activity_id);
  current.ended_at = new Date().toISOString();
  const done = current;
  current = null; persist(); emit();
  return done;
}

export function startActivity(input: Omit<SessionActivity, "id" | "started_at" | "ended_at" | "duration_ms">): SessionActivity {
  if (!current) throw new Error("session-engine: no active session");
  // close previous open activity implicitly
  if (current.active_activity_id) endActivity(current.active_activity_id);
  const a: SessionActivity = { ...input, id: uid("act"), started_at: new Date().toISOString() };
  current.activities.push(a);
  current.active_activity_id = a.id;
  persist(); emit();
  return a;
}

export function updateActivity(id: string, patch: Partial<Pick<SessionActivity, "progress" | "meta" | "label">>): void {
  if (!current) return;
  const a = current.activities.find(x => x.id === id);
  if (!a) return;
  Object.assign(a, patch); persist(); emit();
}

export function endActivity(id: string): void {
  if (!current) return;
  const a = current.activities.find(x => x.id === id);
  if (!a || a.ended_at) return;
  a.ended_at = new Date().toISOString();
  a.duration_ms = new Date(a.ended_at).getTime() - new Date(a.started_at).getTime();
  if (current.active_activity_id === id) current.active_activity_id = undefined;
  persist(); emit();
}

/** Fire-and-forget helper used by modules that don't want to manage lifecycle. */
export function reportActivity(input: {
  kind: SessionActivityKind; label: string; module: string;
  duration_ms?: number; progress?: number; meta?: Record<string, unknown>;
  user_id?: string;
}): void {
  if (!current && input.user_id) startSession({ user_id: input.user_id });
  if (!current) return;
  const a: SessionActivity = {
    id: uid("act"),
    kind: input.kind, label: input.label, module: input.module,
    started_at: new Date().toISOString(),
    ended_at: input.duration_ms ? new Date(Date.now() + input.duration_ms).toISOString() : undefined,
    duration_ms: input.duration_ms,
    progress: input.progress, meta: input.meta,
  };
  current.activities.push(a); persist(); emit();
}

export function getCurrentSession(): StudySession | null { return current; }

export function subscribe(fn: Listener): () => void {
  listeners.add(fn); return () => { listeners.delete(fn); };
}

export function sessionSummary(s: StudySession = current!): {
  total_ms: number; activity_count: number; by_module: Record<string, number>;
  progress: number;
} | null {
  if (!s) return null;
  const now = Date.now();
  let total = 0; const byMod: Record<string, number> = {};
  for (const a of s.activities) {
    const end = a.ended_at ? new Date(a.ended_at).getTime() : now;
    const dur = Math.max(0, end - new Date(a.started_at).getTime());
    total += dur;
    byMod[a.module] = (byMod[a.module] ?? 0) + dur;
  }
  const progress = s.planned_duration_ms ? Math.min(1, total / s.planned_duration_ms) : 0;
  return { total_ms: total, activity_count: s.activities.length, by_module: byMod, progress };
}
