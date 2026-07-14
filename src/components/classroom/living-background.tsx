import { useEffect, useState } from "react";
import { useReducedMotion } from "@/lib/motion";
import { currentDayPart, type DayPart } from "@/lib/classroom-motion";

/**
 * Classroom V4 — Living Background.
 *
 * A quiet, time-of-day ambient layer that lives behind Classroom content.
 * GPU-only transforms, respects prefers-reduced-motion, and pauses when
 * the tab is hidden. No layout impact, no interaction target.
 */

const PALETTES: Record<DayPart, { a: string; b: string; c: string }> = {
  morning: {
    a: "color-mix(in oklab, hsl(35 90% 70%) 22%, transparent)",
    b: "color-mix(in oklab, hsl(20 95% 72%) 18%, transparent)",
    c: "color-mix(in oklab, hsl(200 80% 78%) 14%, transparent)",
  },
  afternoon: {
    a: "color-mix(in oklab, hsl(210 90% 78%) 18%, transparent)",
    b: "color-mix(in oklab, hsl(190 90% 82%) 16%, transparent)",
    c: "color-mix(in oklab, hsl(45 90% 82%) 12%, transparent)",
  },
  evening: {
    a: "color-mix(in oklab, hsl(280 60% 65%) 20%, transparent)",
    b: "color-mix(in oklab, hsl(15 80% 62%) 18%, transparent)",
    c: "color-mix(in oklab, hsl(220 70% 55%) 16%, transparent)",
  },
  night: {
    a: "color-mix(in oklab, hsl(230 70% 55%) 22%, transparent)",
    b: "color-mix(in oklab, hsl(260 60% 50%) 20%, transparent)",
    c: "color-mix(in oklab, hsl(200 50% 45%) 14%, transparent)",
  },
};

export function LivingBackground() {
  const reduced = useReducedMotion();
  const [dp, setDp] = useState<DayPart>(() => currentDayPart());
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setDp(currentDayPart()), 5 * 60 * 1000);
    const onVis = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, []);

  const p = PALETTES[dp];
  const animate = !reduced && !hidden;

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={{ contain: "strict" }}
    >
      <div
        className="absolute -top-40 -left-32 h-[52vmax] w-[52vmax] rounded-full blur-3xl"
        style={{
          background: `radial-gradient(closest-side, ${p.a}, transparent 70%)`,
          transform: "translate3d(0,0,0)",
          animation: animate ? "classroom-breathe-a 18s ease-in-out infinite" : undefined,
          willChange: animate ? "transform, opacity" : undefined,
        }}
      />
      <div
        className="absolute -bottom-48 -right-40 h-[58vmax] w-[58vmax] rounded-full blur-3xl"
        style={{
          background: `radial-gradient(closest-side, ${p.b}, transparent 70%)`,
          transform: "translate3d(0,0,0)",
          animation: animate ? "classroom-breathe-b 22s ease-in-out infinite" : undefined,
          willChange: animate ? "transform, opacity" : undefined,
        }}
      />
      <div
        className="absolute top-1/3 left-1/2 h-[40vmax] w-[40vmax] -translate-x-1/2 rounded-full blur-3xl opacity-70"
        style={{
          background: `radial-gradient(closest-side, ${p.c}, transparent 70%)`,
          animation: animate ? "classroom-breathe-c 26s ease-in-out infinite" : undefined,
          willChange: animate ? "transform, opacity" : undefined,
        }}
      />
      <style>{`
        @keyframes classroom-breathe-a {
          0%, 100% { transform: translate3d(0,0,0) scale(1); opacity: .9; }
          50%      { transform: translate3d(2%, 1%, 0) scale(1.06); opacity: 1; }
        }
        @keyframes classroom-breathe-b {
          0%, 100% { transform: translate3d(0,0,0) scale(1); opacity: .85; }
          50%      { transform: translate3d(-2%, -1%, 0) scale(1.05); opacity: 1; }
        }
        @keyframes classroom-breathe-c {
          0%, 100% { transform: translate(-50%, 0) scale(1); opacity: .55; }
          50%      { transform: translate(-50%, -2%) scale(1.04); opacity: .8; }
        }
      `}</style>
    </div>
  );
}
