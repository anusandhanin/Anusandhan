import { useEffect, useState } from "react";
import { atmosphereGradient, getSeason, getTimeOfDay, seasonBadge } from "@/lib/profile-atmosphere";

/**
 * AmbientAtmosphere — additive, non-interactive lighting layer that adapts
 * to time-of-day and highlights subtle seasonal moments. Respects
 * prefers-reduced-motion by disabling particles.
 */
export function AmbientAtmosphere() {
  const [tod, setTod] = useState(() => getTimeOfDay());
  const [season] = useState(() => getSeason());
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.("change", onChange);
    const t = setInterval(() => setTod(getTimeOfDay()), 60_000);
    return () => { mq.removeEventListener?.("change", onChange); clearInterval(t); };
  }, []);

  const badge = seasonBadge(season);

  return (
    <>
      {/* time-of-day light wash — animated cross-fade via css transition on background */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 transition-[background] duration-[2000ms] ease-out"
        style={{ background: atmosphereGradient(tod) }}
      />

      {/* very slow drifting dust motes (skip on reduced motion) */}
      {!reduced && (
        <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          {Array.from({ length: 14 }).map((_, i) => (
            <span
              key={i}
              className="absolute block rounded-full opacity-40"
              style={{
                width: 2 + (i % 3),
                height: 2 + (i % 3),
                left: `${(i * 7.3) % 100}%`,
                top: `${(i * 11.7) % 100}%`,
                background: "oklch(0.95 0.02 90 / 0.6)",
                animation: `dust-drift ${28 + (i % 7) * 4}s linear ${-i * 3}s infinite`,
                filter: "blur(0.5px)",
              }}
            />
          ))}
          <style>{`@keyframes dust-drift {
            0% { transform: translate3d(0,0,0); }
            50% { transform: translate3d(20px,-30px,0); }
            100% { transform: translate3d(0,0,0); }
          }`}</style>
        </div>
      )}

      {/* seasonal ribbon — quiet, appears only when a moment applies */}
      {badge && (
        <div className="pointer-events-none fixed top-2 right-2 z-[5] hidden sm:block">
          <div className="rounded-full border border-border/60 bg-background/70 backdrop-blur px-3 py-1 text-[11px] text-muted-foreground shadow-sm">
            <span className="font-medium text-foreground/90">{badge.label}</span>
            <span className="mx-1.5 opacity-40">·</span>
            <span>{badge.hint}</span>
          </div>
        </div>
      )}
    </>
  );
}
