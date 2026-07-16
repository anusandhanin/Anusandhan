/**
 * Focus Resume — persists a lightweight snapshot of the current
 * Focus session (module, route, scroll position, module-specific
 * cursor such as current question / page / open note) so an
 * unexpected interruption — refresh, crash, power loss — can be
 * recovered on the next visit.
 *
 * Snapshots are stored in localStorage under a rotating key. The
 * engine writes on a heartbeat while Focus Mode is active and
 * clears the snapshot on clean exit. Consumers ask for the most
 * recent snapshot via `focusResume.take()`.
 */

import type { FocusModule } from "./deep-focus-analytics";
import type { FocusProfileId } from "./focus-profiles";

export interface FocusResumeSnapshot {
  version: 1;
  module: FocusModule;
  profileId: FocusProfileId;
  route: string;
  scrollY: number;
  timer_ms?: number;
  cursor?: Record<string, unknown>;   // module-defined (questionId, page, noteId…)
  drafts?: Record<string, string>;    // module-defined (short strings only)
  captured_at: string;                // ISO
}

const LS_KEY = "anusandhan.focus.resume.v1";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

function safeRead(): FocusResumeSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw) as FocusResumeSnapshot;
    if (Date.now() - new Date(snap.captured_at).getTime() > MAX_AGE_MS) {
      window.localStorage.removeItem(LS_KEY);
      return null;
    }
    return snap;
  } catch { return null; }
}

function safeWrite(snap: FocusResumeSnapshot | null) {
  if (typeof window === "undefined") return;
  try {
    if (snap) window.localStorage.setItem(LS_KEY, JSON.stringify(snap));
    else      window.localStorage.removeItem(LS_KEY);
  } catch { /* ignore */ }
}

export const focusResume = {
  /** Write / overwrite the current snapshot. Called on heartbeat. */
  save(input: Omit<FocusResumeSnapshot, "version" | "captured_at">): FocusResumeSnapshot {
    const snap: FocusResumeSnapshot = { version: 1, captured_at: new Date().toISOString(), ...input };
    safeWrite(snap);
    return snap;
  },

  /** Peek at the current snapshot without consuming it. */
  peek(): FocusResumeSnapshot | null { return safeRead(); },

  /** Read AND consume the snapshot (typical after showing the resume prompt). */
  take(): FocusResumeSnapshot | null {
    const snap = safeRead();
    safeWrite(null);
    return snap;
  },

  clear(): void { safeWrite(null); },
};
