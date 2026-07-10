import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Floating bottom dock. Auto-hides on scroll-down, returns on scroll-up.
 * Wraps arbitrary children (buttons). No layout animations — transform only.
 */
export const FloatingToolbar = memo(function FloatingToolbar({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    lastY.current = window.scrollY;
    const onScroll = () => {
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const y = window.scrollY;
        const dy = y - lastY.current;
        if (Math.abs(dy) < 8) return;
        // Hide when scrolling down past 200px; show on scroll up or near top.
        if (dy > 0 && y > 240) setHidden(true);
        else if (dy < 0) setHidden(false);
        lastY.current = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <div
      className={cn(
        "fixed z-40 left-1/2 -translate-x-1/2 bottom-4",
        "transition-[transform,opacity] duration-200 ease-out",
        hidden ? "translate-y-[140%] opacity-0 pointer-events-none" : "translate-y-0 opacity-100",
      )}
      style={{ willChange: "transform" }}
      role="toolbar"
      aria-label="Reader actions"
    >
      <div className="reader-glass reader-dock-shadow elev-2 rounded-full px-2 py-1.5 flex items-center gap-1 motion-fx-rise">
        {children}
      </div>
    </div>
  );
});
