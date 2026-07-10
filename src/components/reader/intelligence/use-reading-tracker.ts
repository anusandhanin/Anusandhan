import { useEffect, useRef } from "react";
import { usePersistentState } from "@/components/reader/premium/use-persistent-state";

export type ReadingStats = {
  secondsRead: number;
  maxScrollPct: number;
  sessions: number;
  lastReadAt: string | null;
  /** Words per minute — computed rolling average. */
  wpm: number | null;
};

const IDLE_THRESHOLD_MS = 30_000;

/**
 * Phase C — Reading Intelligence.
 * Tracks active reading time (pauses on tab blur / idle), max scroll %, and
 * derives WPM from note word count. Persisted per (user, note) in localStorage.
 */
export function useReadingTracker(noteId: string, wordCount: number | null) {
  const key = `reader:stats:${noteId}`;
  const [stats, setStats] = usePersistentState<ReadingStats>(key, {
    secondsRead: 0,
    maxScrollPct: 0,
    sessions: 0,
    lastReadAt: null,
    wpm: null,
  });

  const lastTick = useRef<number>(Date.now());
  const lastActivity = useRef<number>(Date.now());
  const sessionCounted = useRef(false);

  useEffect(() => {
    if (!noteId) return;
    if (!sessionCounted.current) {
      sessionCounted.current = true;
      setStats((s) => ({ ...s, sessions: s.sessions + 1, lastReadAt: new Date().toISOString() }));
    }

    const bumpActivity = () => { lastActivity.current = Date.now(); };
    window.addEventListener("scroll", bumpActivity, { passive: true });
    window.addEventListener("mousemove", bumpActivity, { passive: true });
    window.addEventListener("keydown", bumpActivity);

    const interval = window.setInterval(() => {
      const now = Date.now();
      const delta = (now - lastTick.current) / 1000;
      lastTick.current = now;
      if (document.hidden) return;
      if (now - lastActivity.current > IDLE_THRESHOLD_MS) return;

      // Track max scroll %
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(1, window.scrollY / max) : 0;

      setStats((s) => {
        const secondsRead = s.secondsRead + delta;
        const maxScrollPct = Math.max(s.maxScrollPct, pct);
        const wpm =
          wordCount && secondsRead > 30
            ? Math.round((wordCount * maxScrollPct) / (secondsRead / 60))
            : s.wpm;
        return { ...s, secondsRead, maxScrollPct, wpm, lastReadAt: new Date().toISOString() };
      });
    }, 5000);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("scroll", bumpActivity);
      window.removeEventListener("mousemove", bumpActivity);
      window.removeEventListener("keydown", bumpActivity);
    };
  }, [noteId, wordCount, setStats]);

  return stats;
}
