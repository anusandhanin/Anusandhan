import { useEffect, useState } from "react";

export type Heading = { id: string; text: string; level: number };

/**
 * Scans the article container for h1/h2/h3 (assigning ids when missing),
 * then tracks the currently visible one via IntersectionObserver.
 * Emits a stable ordered list of headings and the active id.
 */
export function useActiveHeading(containerId: string, contentSignal: unknown) {
  const [headings, setHeadings] = useState<Heading[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  // Extract headings whenever content changes.
  useEffect(() => {
    const root = document.getElementById(containerId);
    if (!root) return;
    // Wait a frame for markdown to render.
    const t = requestAnimationFrame(() => {
      const nodes = Array.from(root.querySelectorAll<HTMLElement>("h1, h2, h3"));
      const list: Heading[] = nodes.map((el, i) => {
        if (!el.id) {
          const slug = (el.textContent ?? `section-${i}`)
            .toLowerCase()
            .replace(/[^a-z0-9\s-]/g, "")
            .trim()
            .replace(/\s+/g, "-")
            .slice(0, 60);
          el.id = slug || `section-${i}`;
        }
        return { id: el.id, text: el.textContent ?? "", level: Number(el.tagName[1]) };
      });
      setHeadings(list);
    });
    return () => cancelAnimationFrame(t);
  }, [containerId, contentSignal]);

  // Observe active heading.
  useEffect(() => {
    if (headings.length === 0) return;
    const els = headings
      .map((h) => document.getElementById(h.id))
      .filter((e): e is HTMLElement => !!e);
    if (els.length === 0) return;

    const visible = new Map<string, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            visible.set(entry.target.id, entry.intersectionRatio);
          } else {
            visible.delete(entry.target.id);
          }
        }
        // Pick the first visible heading in document order for stability.
        let next: string | null = null;
        for (const el of els) {
          if (visible.has(el.id)) { next = el.id; break; }
        }
        if (next) setActiveId((cur) => (cur === next ? cur : next));
      },
      { rootMargin: "-15% 0px -70% 0px", threshold: [0, 0.1, 0.5, 1] },
    );
    for (const el of els) io.observe(el);
    return () => io.disconnect();
  }, [headings]);

  return { headings, activeId };
}
