/**
 * Editor hooks — history/undo, autosave to localStorage, keyboard.
 * Kept in one file to reduce module churn; each hook is standalone.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Block, Infographic } from "./shared";

const AUTOSAVE_KEY = (id: string) => `anusandhan.infographics.autosave.${id}`;

export function useHistory<T>(initial: T, max = 50) {
  const [stack, setStack] = useState<T[]>([initial]);
  const [idx, setIdx] = useState(0);
  const push = useCallback((next: T) => {
    setStack((s) => {
      const cut = s.slice(0, idx + 1);
      cut.push(next);
      return cut.slice(-max);
    });
    setIdx((i) => Math.min(i + 1, max - 1));
  }, [idx, max]);
  const undo = useCallback(() => {
    if (idx === 0) return null;
    const nextIdx = idx - 1;
    setIdx(nextIdx);
    return stack[nextIdx];
  }, [idx, stack]);
  const redo = useCallback(() => {
    if (idx >= stack.length - 1) return null;
    const nextIdx = idx + 1;
    setIdx(nextIdx);
    return stack[nextIdx];
  }, [idx, stack]);
  const reset = useCallback((v: T) => { setStack([v]); setIdx(0); }, []);
  return { push, undo, redo, reset, canUndo: idx > 0, canRedo: idx < stack.length - 1 };
}

/** Debounced localStorage autosave. Returns saving state + last-saved time. */
export function useAutosave(g: Infographic, onSaved?: (g: Infographic) => void, delay = 800) {
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    setSaving(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      try {
        localStorage.setItem(AUTOSAVE_KEY(g.id), JSON.stringify({ ...g, updatedAt: Date.now() }));
        setLastSaved(Date.now());
        onSaved?.(g);
      } catch { /* quota */ }
      setSaving(false);
    }, delay);
    return () => { if (timer.current) clearTimeout(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(g.blocks), g.title, g.theme, g.template, g.orientation]);
  return { saving, lastSaved };
}

export function loadAutosaveDraft(id: string): Infographic | null {
  try { return JSON.parse(localStorage.getItem(AUTOSAVE_KEY(id)) || "null"); } catch { return null; }
}

/** Version snapshot helpers. */
export function pushVersion(g: Infographic, label?: string): Infographic {
  const versions = [
    { id: Math.random().toString(36).slice(2, 10), ts: Date.now(), label, snapshot: g.blocks },
    ...(g.versions ?? []),
  ].slice(0, 30);
  return { ...g, versions };
}

/** Keyboard shortcuts. Pass a map of key → handler. */
export function useHotkeys(map: Record<string, (e: KeyboardEvent) => void>) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      const mod = e.metaKey || e.ctrlKey;
      const parts: string[] = [];
      if (mod) parts.push("mod");
      if (e.shiftKey) parts.push("shift");
      if (e.altKey) parts.push("alt");
      parts.push(e.key.toLowerCase());
      const combo = parts.join("+");
      const fn = map[combo];
      if (fn) { e.preventDefault(); fn(e); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [map]);
}

/** Convenience: apply a block-array patch through the history stack. */
export function useBlocksHistory(initial: Block[]) {
  const h = useHistory<Block[]>(initial);
  const set = useCallback((next: Block[]) => { h.push(next); }, [h]);
  return { ...h, set };
}
