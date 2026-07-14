/**
 * Launch bus — hands a MockLaunchPayload from an entry point to the
 * Mock Test engine without exposing orchestration in the URL.
 *
 * Backed by sessionStorage so payloads survive the client-side
 * navigation to `/ai/mock-tests` but never leak across tabs / sessions.
 * Payloads are single-use: the engine consumes and clears.
 */

import type { MockLaunchPayload } from "./launch-contract";

const KEY = "anusandhan.mock-launch.v1";
const MAX_AGE_MS = 30_000;

function safeStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try { return window.sessionStorage; } catch { return null; }
}

export function publishLaunchPayload(payload: MockLaunchPayload): void {
  const s = safeStorage();
  if (!s) return;
  const stamped: MockLaunchPayload = { ...payload, issuedAt: Date.now() };
  try { s.setItem(KEY, JSON.stringify(stamped)); } catch { /* ignore */ }
}

/** Reads and clears the current payload, if any and fresh. */
export function consumeLaunchPayload(): MockLaunchPayload | null {
  const s = safeStorage();
  if (!s) return null;
  const raw = s.getItem(KEY);
  if (!raw) return null;
  try { s.removeItem(KEY); } catch { /* ignore */ }
  try {
    const parsed = JSON.parse(raw) as MockLaunchPayload;
    if (!parsed || typeof parsed !== "object") return null;
    if (parsed.issuedAt && Date.now() - parsed.issuedAt > MAX_AGE_MS) return null;
    return parsed;
  } catch { return null; }
}

/** Non-destructive peek (used by tests / diagnostics only). */
export function peekLaunchPayload(): MockLaunchPayload | null {
  const s = safeStorage();
  if (!s) return null;
  const raw = s.getItem(KEY);
  if (!raw) return null;
  try { return JSON.parse(raw) as MockLaunchPayload; } catch { return null; }
}
