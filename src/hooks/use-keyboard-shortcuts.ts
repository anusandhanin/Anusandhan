/**
 * V7 — Universal keyboard experience.
 *
 * Single shared listener that mounts once (via `<GlobalShortcuts />`)
 * and exposes helper hooks. Any surface can register local shortcuts
 * with `useShortcut(key, handler)` — they auto-cleanup and respect
 * focused text inputs.
 */
import { useEffect } from "react";

export type Shortcut = {
  /** Lowercase key, e.g. "k", "/", "f", "Escape". */
  key: string;
  /** Requires Ctrl (Windows/Linux) or Cmd (macOS). */
  meta?: boolean;
  shift?: boolean;
  /** Human-readable action label for tooltips. */
  label?: string;
};

/** Canonical platform shortcuts — mirror in tooltips. */
export const SHORTCUTS = {
  search:        { key: "/",       label: "Search" },
  commandPalette:{ key: "k", meta: true, label: "Command palette" },
  focusMode:     { key: "f",       label: "Toggle focus mode" },
  openNotes:     { key: "n",       label: "Open notes" },
  openQuiz:      { key: "q",       label: "Open quiz" },
  openRaman:     { key: "r",       label: "Ask Raman" },
  exit:          { key: "Escape",  label: "Exit / close" },
} as const satisfies Record<string, Shortcut>;

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    el.isContentEditable
  );
}

export function matchShortcut(e: KeyboardEvent, s: Shortcut): boolean {
  if (e.key.toLowerCase() !== s.key.toLowerCase() && e.key !== s.key) return false;
  const meta = e.metaKey || e.ctrlKey;
  if (Boolean(s.meta) !== meta) return false;
  if (Boolean(s.shift) !== e.shiftKey) return false;
  return true;
}

export function useShortcut(
  shortcut: Shortcut,
  handler: (e: KeyboardEvent) => void,
  opts: { allowInInputs?: boolean; enabled?: boolean } = {},
) {
  const { allowInInputs = false, enabled = true } = opts;
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (!allowInInputs && isTypingTarget(e.target)) return;
      if (!matchShortcut(e, shortcut)) return;
      e.preventDefault();
      handler(e);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcut.key, shortcut.meta, shortcut.shift, handler, allowInInputs, enabled]);
}

/** Format a shortcut for tooltips: e.g. "⌘K", "F", "/". */
export function formatShortcut(s: Shortcut): string {
  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform);
  const mod = s.meta ? (isMac ? "⌘" : "Ctrl+") : "";
  const shift = s.shift ? (isMac ? "⇧" : "Shift+") : "";
  const key = s.key.length === 1 ? s.key.toUpperCase() : s.key;
  return `${mod}${shift}${key}`;
}
