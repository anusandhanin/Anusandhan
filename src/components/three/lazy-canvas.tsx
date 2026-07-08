import { lazy, Suspense, useEffect, useState } from "react";
import { useReducedMotion } from "@/lib/motion";

const InternalScene = lazy(() =>
  import("@/components/home/hero-scene").then((m) => ({ default: m.HeroScene })),
);

/**
 * Wraps the r3f hero scene with:
 *  - client-only mount (WebGL is unavailable during SSR)
 *  - Suspense fallback so first paint is instant
 *  - reduced-motion respect (renders the static SVG fallback instead)
 *  - viewport gate for mobile — <768px gets the static fallback
 */
export function LazyHeroCanvas({ fallback }: { fallback: React.ReactNode }) {
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia("(max-width: 767px)");
    setNarrow(mq.matches);
    const h = (e: MediaQueryListEvent) => setNarrow(e.matches);
    mq.addEventListener?.("change", h);
    return () => mq.removeEventListener?.("change", h);
  }, []);

  if (!mounted || reduced || narrow) return <>{fallback}</>;

  return (
    <Suspense fallback={fallback}>
      <InternalScene />
    </Suspense>
  );
}
