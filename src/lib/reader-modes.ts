// Additive reader-mode toggles for the immersive Classroom reader.
// Layered on top of `useReadingPrefs` (which owns theme/size/width/spacing/font).
// Client-only; persisted in localStorage.
import { useCallback, useEffect, useMemo, useState } from "react";

export type ReaderModes = {
  /** Dim/hide side panels, remove decorative chrome, keep only the reader. */
  focus: boolean;
  /** Full-screen (hides app shell + both panels), maximum immersion. */
  distractionFree: boolean;
  /** Continuous scroll vs paginated (page-mode CSS). */
  pageMode: boolean;
};

const DEFAULTS: ReaderModes = {
  focus: false,
  distractionFree: false,
  pageMode: false,
};

const KEY = (uid: string | null | undefined) =>
  `classroom:reader-modes:${uid ?? "anon"}`;

function load(uid: string | null | undefined): ReaderModes {
  try {
    const raw = localStorage.getItem(KEY(uid));
    if (!raw) return DEFAULTS;
    return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<ReaderModes>) };
  } catch {
    return DEFAULTS;
  }
}

function save(uid: string | null | undefined, m: ReaderModes) {
  try { localStorage.setItem(KEY(uid), JSON.stringify(m)); } catch { /* ignore */ }
}

export function useReaderModes(uid: string | null | undefined) {
  const [modes, setModes] = useState<ReaderModes>(DEFAULTS);

  useEffect(() => { setModes(load(uid)); }, [uid]);

  const update = useCallback((patch: Partial<ReaderModes>) => {
    setModes((m) => {
      const next = { ...m, ...patch };
      save(uid, next);
      return next;
    });
  }, [uid]);

  const toggle = useCallback((k: keyof ReaderModes) => {
    setModes((m) => {
      const next = { ...m, [k]: !m[k] };
      save(uid, next);
      return next;
    });
  }, [uid]);

  // Keyboard: F = focus, Shift+F = distraction-free, P = page mode.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "F" && e.shiftKey) { e.preventDefault(); toggle("distractionFree"); }
      else if (e.key === "f") { e.preventDefault(); toggle("focus"); }
      else if (e.key === "p") { e.preventDefault(); toggle("pageMode"); }
      else if (e.key === "Escape" && (load(uid).focus || load(uid).distractionFree)) {
        e.preventDefault();
        update({ focus: false, distractionFree: false });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, update, uid]);

  const surfaceClass = useMemo(() => [
    modes.focus ? "reader-focus" : "",
    modes.distractionFree ? "reader-distraction-free" : "",
    modes.pageMode ? "reader-page-mode" : "",
  ].filter(Boolean).join(" "), [modes]);

  return { modes, update, toggle, surfaceClass };
}
