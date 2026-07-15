/**
 * Session persistence — snapshots session state to localStorage so
 * "Continue with Raman" can rehydrate. Server-backed sync (user_kv_store)
 * is layered on top by callers; this module is pure client.
 */
import type { SessionState } from "./types";

const KEY = "anusandhan.session.resume.v1";

export interface ResumeSnapshot {
  state: SessionState;
  scroll?: number;
  savedAt: number;
}

export function saveSnapshot(state: SessionState, extras: { scroll?: number } = {}): void {
  if (typeof window === "undefined") return;
  try {
    const snap: ResumeSnapshot = { state, scroll: extras.scroll, savedAt: Date.now() };
    window.localStorage.setItem(KEY, JSON.stringify(snap));
  } catch {
    /* quota / privacy mode — ignore */
  }
}

export function loadSnapshot(): ResumeSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw) as ResumeSnapshot;
    if (!snap?.state?.id) return null;
    return snap;
  } catch {
    return null;
  }
}

export function clearSnapshot(): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(KEY); } catch { /* ignore */ }
}
