/**
 * useWorkspaceMemory — generic per-scope memory hook (RC1).
 *
 * Small, module-agnostic helper. Modules pass a stable `scope` string
 * (e.g. `"notes:<noteId>"`, `"mock:<mockId>"`) and the hook persists
 * arbitrary UI state (scroll, zoom, expanded ids, selected question,
 * sidebar collapsed …) to `localStorage` with a debounced write.
 *
 * Sits alongside the richer study-workspace snapshot machinery; use
 * this hook for lightweight per-module UI state that doesn't belong
 * in the shared layout snapshot.
 */

import { useCallback, useEffect, useRef, useState } from "react";

const NS = "anusandhan.workspace-memory.v1";

function readAll(): Record<string, unknown> {
  if (typeof window === "undefined") return {};
  try { const raw = window.localStorage.getItem(NS); return raw ? JSON.parse(raw) : {}; }
  catch { return {}; }
}
function writeAll(v: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(NS, JSON.stringify(v)); } catch { /* ignore */ }
}

export function useWorkspaceMemory<T extends Record<string, unknown>>(
  scope: string, initial: T, opts: { debounceMs?: number } = {},
): [T, (patch: Partial<T> | ((prev: T) => Partial<T>)) => void, () => void] {
  const { debounceMs = 300 } = opts;
  const [state, setState] = useState<T>(() => {
    const all = readAll();
    return { ...initial, ...((all[scope] as Partial<T>) ?? {}) } as T;
  });
  const timer = useRef<number | null>(null);
  const latest = useRef(state); latest.current = state;

  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  const update = useCallback((patch: Partial<T> | ((prev: T) => Partial<T>)) => {
    setState(prev => {
      const next = { ...prev, ...(typeof patch === "function" ? patch(prev) : patch) };
      latest.current = next;
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        const all = readAll(); all[scope] = next; writeAll(all);
      }, debounceMs);
      return next;
    });
  }, [scope, debounceMs]);

  const clear = useCallback(() => {
    const all = readAll(); delete all[scope]; writeAll(all);
    setState(initial);
  }, [scope, initial]);

  return [state, update, clear];
}

export function readWorkspaceMemory<T>(scope: string): T | null {
  const all = readAll();
  return (all[scope] as T) ?? null;
}
