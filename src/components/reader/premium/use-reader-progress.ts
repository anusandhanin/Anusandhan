import { useEffect, useRef, useState } from "react";
import { usePersistentState } from "./use-persistent-state";

type ProgressMap = Record<string, { pct: number; y: number; done: boolean; updated: number }>;

/**
 * Tracks scroll % of a container/window, restores last position, persists progress per noteId.
 * Uses passive listeners + rAF throttling. No React re-render per scroll frame — only on % change (rounded).
 */
export function useReaderProgress(noteId: string | undefined) {
  const [map, setMap] = usePersistentState<ProgressMap>("reader.progress.v1", {});
  const [pct, setPct] = useState(0);
  const rafRef = useRef<number | null>(null);
  const lastPct = useRef(0);
  const restoredRef = useRef(false);

  // Restore once when noteId available.
  useEffect(() => {
    if (!noteId || restoredRef.current) return;
    const saved = map[noteId];
    if (saved && saved.y > 100) {
      // wait a frame so layout is settled
      requestAnimationFrame(() => {
        window.scrollTo({ top: saved.y, behavior: "auto" });
        restoredRef.current = true;
      });
    } else {
      restoredRef.current = true;
    }
  }, [noteId, map]);

  useEffect(() => {
    if (!noteId) return;
    const onScroll = () => {
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const y = window.scrollY;
        const doc = document.documentElement;
        const max = Math.max(1, doc.scrollHeight - window.innerHeight);
        const raw = Math.min(1, Math.max(0, y / max));
        const rounded = Math.round(raw * 100);
        if (rounded !== lastPct.current) {
          lastPct.current = rounded;
          setPct(rounded);
        }
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [noteId]);

  // Persist debounced (every ~800ms while scrolling stops).
  useEffect(() => {
    if (!noteId) return;
    const t = window.setTimeout(() => {
      setMap((prev) => ({
        ...prev,
        [noteId]: {
          pct,
          y: window.scrollY,
          done: pct >= 95,
          updated: Date.now(),
        },
      }));
    }, 800);
    return () => window.clearTimeout(t);
  }, [pct, noteId, setMap]);

  return { pct, done: pct >= 95 };
}
