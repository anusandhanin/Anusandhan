import { useEffect, useRef } from "react";
import { publishReaderEvent } from "@/lib/reader-data";
import { recordReaderMemory } from "@/lib/reader-ai/reader-memory";

type Args = {
  userId: string;
  noteId: string;
  containerId: string;
  /** Whether the article has finished loading */
  ready: boolean;
};

/**
 * Phase D — Live Learning Memory adapter.
 *
 * Additive-only: reuses the existing `publishReaderEvent` (Cloud analytics
 * pipeline) and `recordReaderMemory` (local learning memory). Emits:
 *   - `section.viewed`  when a heading enters the viewport for >2s
 *   - `note.completed`  when scroll depth crosses 90%
 *
 * Writes are batched via requestIdleCallback so scrolling stays smooth.
 */
export function useLearningSync({ userId, noteId, containerId, ready }: Args) {
  const seenHeadings = useRef(new Set<string>());
  const dwellTimers = useRef(new Map<string, number>());
  const completed = useRef(false);

  useEffect(() => {
    if (!ready || !userId || !noteId) return;
    const root = document.getElementById(containerId);
    if (!root) return;

    const headings = Array.from(root.querySelectorAll<HTMLElement>("h1, h2, h3"));
    const idle = (cb: () => void) => {
      const rIC = (window as unknown as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
      if (typeof rIC === "function") rIC(cb);
      else window.setTimeout(cb, 200);
    };

    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const text = (e.target as HTMLElement).textContent?.trim() || "";
        if (!text) continue;
        if (e.isIntersecting) {
          if (dwellTimers.current.has(text)) continue;
          const t = window.setTimeout(() => {
            if (seenHeadings.current.has(text)) return;
            seenHeadings.current.add(text);
            idle(() => {
              recordReaderMemory(userId, { concepts_touched: [text] });
              void publishReaderEvent(userId, noteId, "concept.tagged", { heading: text });
            });
          }, 2000);
          dwellTimers.current.set(text, t);
        } else {
          const t = dwellTimers.current.get(text);
          if (t) { window.clearTimeout(t); dwellTimers.current.delete(text); }
        }
      }
    }, { threshold: 0.6 });

    headings.forEach((h) => io.observe(h));

    const onScroll = () => {
      if (completed.current) return;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      if (max <= 0) return;
      const pct = window.scrollY / max;
      if (pct >= 0.9) {
        completed.current = true;
        idle(() => void publishReaderEvent(userId, noteId, "note.updated", { completed: true, scroll_pct: pct }));
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      io.disconnect();
      dwellTimers.current.forEach((t) => window.clearTimeout(t));
      dwellTimers.current.clear();
      window.removeEventListener("scroll", onScroll);
    };
  }, [ready, userId, noteId, containerId]);
}
