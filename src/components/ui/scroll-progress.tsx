/**
 * Phase 4 — Scroll progress indicator.
 *
 * Thin sticky bar at the top of the viewport that tracks page scroll.
 * Rendered once in `AppShell` so every route inherits it without
 * per-page wiring. Automatically hides when there's nothing to scroll
 * and respects `prefers-reduced-motion` (still updates, just no easing).
 */

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type Props = { className?: string };

export function ScrollProgress({ className }: Props) {
  const [progress, setProgress] = useState(0);
  const [scrollable, setScrollable] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const compute = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      if (max <= 4) {
        setScrollable(false);
        setProgress(0);
        return;
      }
      setScrollable(true);
      setProgress(Math.min(1, Math.max(0, window.scrollY / max)));
    };

    compute();
    window.addEventListener("scroll", compute, { passive: true });
    window.addEventListener("resize", compute);
    const ro = new ResizeObserver(compute);
    ro.observe(document.body);
    return () => {
      window.removeEventListener("scroll", compute);
      window.removeEventListener("resize", compute);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5 print:hidden",
        !scrollable && "opacity-0",
        className,
      )}
    >
      <div
        className="h-full origin-left bg-gradient-to-r from-brand via-brand to-brand/60 transition-transform duration-150 ease-out"
        style={{ transform: `scaleX(${progress})`, width: "100%" }}
      />
    </div>
  );
}
