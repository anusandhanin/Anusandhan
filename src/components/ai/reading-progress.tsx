import { useEffect, useState } from "react";

/**
 * A subtle 2px progress bar that reflects how far the user has scrolled
 * through the given target element (defaults to the document body).
 * Sticks to the top of the containing viewport region.
 */
export function ReadingProgress({ targetId }: { targetId?: string }) {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    const compute = () => {
      const el = targetId ? document.getElementById(targetId) : null;
      if (el) {
        const rect = el.getBoundingClientRect();
        const vh = window.innerHeight || document.documentElement.clientHeight;
        const total = Math.max(1, rect.height - vh);
        const passed = Math.min(total, Math.max(0, -rect.top));
        setPct(Math.min(100, (passed / total) * 100));
      } else {
        const doc = document.documentElement;
        const total = Math.max(1, doc.scrollHeight - doc.clientHeight);
        setPct(Math.min(100, (doc.scrollTop / total) * 100));
      }
    };
    compute();
    const handler = () => requestAnimationFrame(compute);
    window.addEventListener("scroll", handler, { passive: true });
    window.addEventListener("resize", handler);
    return () => {
      window.removeEventListener("scroll", handler);
      window.removeEventListener("resize", handler);
    };
  }, [targetId]);

  return (
    <div
      role="progressbar"
      aria-label="Reading progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className="sticky top-0 z-20 h-[2px] w-full bg-transparent print:hidden"
    >
      <div
        className="h-full bg-brand transition-[width] duration-150 ease-out motion-reduce:transition-none"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function useScrollProgress(targetId?: string): number {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const compute = () => {
      const el = targetId ? document.getElementById(targetId) : null;
      if (el) {
        const rect = el.getBoundingClientRect();
        const vh = window.innerHeight || document.documentElement.clientHeight;
        const total = Math.max(1, rect.height - vh);
        const passed = Math.min(total, Math.max(0, -rect.top));
        setPct(Math.min(100, Math.round((passed / total) * 100)));
      } else {
        const doc = document.documentElement;
        const total = Math.max(1, doc.scrollHeight - doc.clientHeight);
        setPct(Math.min(100, Math.round((doc.scrollTop / total) * 100)));
      }
    };
    compute();
    const handler = () => requestAnimationFrame(compute);
    window.addEventListener("scroll", handler, { passive: true });
    window.addEventListener("resize", handler);
    return () => {
      window.removeEventListener("scroll", handler);
      window.removeEventListener("resize", handler);
    };
  }, [targetId]);
  return pct;
}
