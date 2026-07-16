/**
 * Deep Focus Analytics — additive, client-first.
 *
 * Records completed Focus Mode sessions to `localStorage` so every
 * module can share a unified "Deep Focus" metric independent of total
 * study time. Sessions that end via a page unload while Focus Mode is
 * still active are recorded on the next mount via a heartbeat.
 *
 * Optional: when the caller supplies a supabase client + user id we
 * also fire a `learning_events` row (`kind = "focus_session"`) so
 * server-side analytics can aggregate uninterrupted focus.
 */

export type FocusModule =
  | "quiz"
  | "mock"
  | "tutor"
  | "notes"
  | "flashcards"
  | "mindmap"
  | "pdf"
  | "revision"
  | "pomodoro"
  | "reader"
  | "generic";

export interface DeepFocusSession {
  id: string;
  module: FocusModule;
  started_at: string;   // ISO
  ended_at: string;     // ISO
  duration_ms: number;
  interrupted: boolean; // true if exited before target / via unload
}

const LS_KEY = "anusandhan.deep-focus.sessions.v1";
const HEARTBEAT_KEY = "anusandhan.deep-focus.active.v1";
const MAX_ROWS = 500;

// Minimum session length considered a "deep focus" session (5 min).
export const DEEP_FOCUS_MIN_MS = 5 * 60 * 1000;

function safeRead(): DeepFocusSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as DeepFocusSession[]) : [];
  } catch { return []; }
}

function safeWrite(rows: DeepFocusSession[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_KEY, JSON.stringify(rows.slice(-MAX_ROWS)));
  } catch { /* ignore quota */ }
}

export function listSessions(): DeepFocusSession[] {
  return safeRead();
}

export function recordSession(input: Omit<DeepFocusSession, "id">): DeepFocusSession {
  const row: DeepFocusSession = {
    id: `df_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    ...input,
  };
  const rows = safeRead();
  rows.push(row);
  safeWrite(rows);
  // Best-effort emit onto shared bus if present.
  try {
    window.dispatchEvent(new CustomEvent("anusandhan:deep-focus", { detail: row }));
  } catch { /* ignore */ }
  return row;
}

/* ------------------------------ Heartbeat ------------------------------ */
/**
 * Called by the FocusMode primitive to survive unexpected unloads.
 * On next mount, `reconcileHeartbeat()` closes the dangling session.
 */
export function markHeartbeat(module: FocusModule, started_at: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(HEARTBEAT_KEY, JSON.stringify({ module, started_at }));
  } catch { /* ignore */ }
}

export function clearHeartbeat() {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(HEARTBEAT_KEY); } catch { /* ignore */ }
}

export function reconcileHeartbeat(): DeepFocusSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(HEARTBEAT_KEY);
    if (!raw) return null;
    const { module, started_at } = JSON.parse(raw) as { module: FocusModule; started_at: string };
    window.localStorage.removeItem(HEARTBEAT_KEY);
    const started = new Date(started_at).getTime();
    const now = Date.now();
    const duration_ms = Math.max(0, now - started);
    if (duration_ms < 30_000) return null;
    return recordSession({
      module, started_at, ended_at: new Date(now).toISOString(),
      duration_ms, interrupted: true,
    });
  } catch { return null; }
}

/* ------------------------------ Aggregates ------------------------------ */

export interface DeepFocusStats {
  today_ms: number;
  week_ms: number;
  month_ms: number;
  longest_ms: number;
  sessions_count: number;
  streak_days: number;
}

function startOfDay(d = new Date()) {
  const c = new Date(d); c.setHours(0, 0, 0, 0); return c;
}
function daysAgo(n: number) {
  const c = startOfDay(); c.setDate(c.getDate() - n); return c;
}

export function computeStats(rows: DeepFocusSession[] = safeRead()): DeepFocusStats {
  const qualifying = rows.filter((r) => r.duration_ms >= DEEP_FOCUS_MIN_MS);
  const today = startOfDay().getTime();
  const week = daysAgo(6).getTime();
  const month = daysAgo(29).getTime();

  let today_ms = 0, week_ms = 0, month_ms = 0, longest_ms = 0;
  const dayset = new Set<string>();
  for (const r of qualifying) {
    const t = new Date(r.ended_at).getTime();
    if (t >= month) month_ms += r.duration_ms;
    if (t >= week)  week_ms  += r.duration_ms;
    if (t >= today) today_ms += r.duration_ms;
    if (r.duration_ms > longest_ms) longest_ms = r.duration_ms;
    dayset.add(startOfDay(new Date(r.ended_at)).toISOString().slice(0, 10));
  }

  // Streak: consecutive days ending today with ≥1 qualifying session.
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const key = daysAgo(i).toISOString().slice(0, 10);
    if (dayset.has(key)) streak++;
    else break;
  }

  return {
    today_ms, week_ms, month_ms, longest_ms,
    sessions_count: qualifying.length,
    streak_days: streak,
  };
}

export function formatDuration(ms: number): string {
  const mins = Math.round(ms / 60_000);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}
